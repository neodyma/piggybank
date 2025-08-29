'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { deposit, getPiggybank, listPiggybanks } from '@/lib/piggybank'
import { formatDurationSeconds, PIGGY_DEFAULT_NAME } from '@/lib/utils'
import { useAnchorWallet, useConnection, useWallet } from '@solana/wallet-adapter-react'
import { LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js'
import dayjs from 'dayjs'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

type ListedPiggy = {
  name: string
  unlockTimestamp: number
  bump: number
  pda: PublicKey
}

function tryParsePubkey(v: string): PublicKey | null {
  try {
    return new PublicKey(v.trim())
  } catch {
    return null
  }
}

export default function GiftPage() {
  const wallet = useWallet()
  const { connection } = useConnection()
  const anchorWallet = useAnchorWallet()
  const connected = wallet.connected && wallet.publicKey

  const [recipientInput, setRecipientInput] = useState('')
  const [recipientPk, setRecipientPk] = useState<PublicKey | null>(null)

  const [piggies, setPiggies] = useState<ListedPiggy[]>([])
  const [selectedName, setSelectedName] = useState<string>(PIGGY_DEFAULT_NAME)

  const [pda, setPda] = useState<PublicKey | null>(null)
  const [piggy, setPiggy] = useState<{ unlockTimestamp: number; bump: number } | null>(null)
  const [piggyBalance, setPiggyBalance] = useState(0)

  const [depositSol, setDepositSol] = useState('')
  const [loading, setLoading] = useState(false)

  const listInFlightRef = useRef<Promise<void> | null>(null)
  const currentInFlightRef = useRef<Promise<void> | null>(null)
  const listDebounceRef = useRef<number | null>(null)
  const currentDebounceRef = useRef<number | null>(null)

  const isVisible = () => typeof document === 'undefined' || document.visibilityState === 'visible'
  const debounce = (fn: () => void, ms: number, ref: React.MutableRefObject<number | null>) => {
    if (ref.current) window.clearTimeout(ref.current)
    ref.current = window.setTimeout(() => {
      ref.current = null
      fn()
    }, ms)
  }

  useEffect(() => {
    const pk = tryParsePubkey(recipientInput)
    setRecipientPk(pk)
    setPiggies([])
    setSelectedName(PIGGY_DEFAULT_NAME)
    setPda(null)
    setPiggy(null)
    setPiggyBalance(0)
  }, [recipientInput])

  const refreshList = useCallback(async () => {
    if (!wallet.connected || !anchorWallet || !recipientPk) return
    if (!isVisible()) return

    if (listInFlightRef.current) {
      await listInFlightRef.current
      return
    }

    listInFlightRef.current = (async () => {
      const list = await listPiggybanks(anchorWallet, connection, recipientPk)
      const next = list.map((l) => ({ pda: l.pda, ...l.acc })).sort((a, b) => a.name.localeCompare(b.name))
      setPiggies(next)

      const stillThere = next.some((x) => x.name === selectedName)
      if (!stillThere) {
        setSelectedName(next[0]?.name ?? PIGGY_DEFAULT_NAME)
      }
    })()

    try {
      await listInFlightRef.current
    } finally {
      listInFlightRef.current = null
    }
  }, [wallet.connected, anchorWallet, connection, recipientPk, selectedName])

  const debouncedList = useCallback(
    (ms = 700) => debounce(() => void refreshList(), ms, listDebounceRef),
    [refreshList],
  )

  const refreshCurrent = useCallback(async () => {
    if (!wallet.connected || !anchorWallet || !recipientPk) return
    if (!isVisible()) return
    const name = (selectedName || PIGGY_DEFAULT_NAME).trim()

    if (currentInFlightRef.current) {
      await currentInFlightRef.current
      return
    }

    currentInFlightRef.current = (async () => {
      const { pda: nextPda, acc } = await getPiggybank(wallet, anchorWallet, connection, recipientPk, name)
      setPda(nextPda)

      if (acc) {
        setPiggy({ unlockTimestamp: Number(acc.unlockTimestamp), bump: acc.bump })
      } else {
        setPiggy(null)
      }

      try {
        const info = await connection.getAccountInfo(nextPda, 'confirmed')
        setPiggyBalance(info?.lamports ?? 0)
      } catch {
        setPiggyBalance(0)
      }
    })()

    try {
      await currentInFlightRef.current
    } finally {
      currentInFlightRef.current = null
    }
  }, [wallet.connected, anchorWallet, connection, recipientPk, selectedName, wallet])

  const debouncedCurrent = useCallback(
    (ms = 600) => debounce(() => void refreshCurrent(), ms, currentDebounceRef),
    [refreshCurrent],
  )

  const onLoadRecipient = useCallback(async () => {
    await refreshList()
    await refreshCurrent()
  }, [refreshList, refreshCurrent])

  useEffect(() => {
    if (!recipientPk || !wallet.connected || !anchorWallet) return
    debouncedCurrent(500)
  }, [selectedName, recipientPk, wallet.connected, anchorWallet, debouncedCurrent])

  useEffect(() => {
    if (!pda) return

    let subId: number | null = null
    let stopped = false

    const subscribe = async () => {
      if (stopped || subId !== null) return
      try {
        const info = await connection.getAccountInfo(pda, 'confirmed')
        setPiggyBalance(info?.lamports ?? 0)
      } catch {}
      subId = connection.onAccountChange(pda, (ai) => setPiggyBalance(ai?.lamports ?? 0), 'confirmed')
    }

    const unsubscribe = async () => {
      if (subId !== null) {
        try {
          await connection.removeAccountChangeListener(subId)
        } catch {}
        subId = null
      }
    }

    const onVis = () => {
      if (document.visibilityState === 'visible') subscribe()
      else unsubscribe()
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVis)
    }
    if (typeof document === 'undefined' || document.visibilityState === 'visible') subscribe()

    return () => {
      stopped = true
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVis)
      }
      unsubscribe()
    }
  }, [connection, pda])

  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)

  useEffect(() => {
    if (!piggy) {
      setSecondsLeft(null)
      return
    }
    const target = piggy.unlockTimestamp
    const tick = () => {
      const now = Math.floor(Date.now() / 1000)
      setSecondsLeft(Math.max(0, target - now))
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [piggy])

  const isUnlocked = secondsLeft !== null && secondsLeft <= 0
  const unlockTime = useMemo(
    () => (piggy ? dayjs.unix(piggy.unlockTimestamp).format('YYYY-MM-DD HH:mm:ss') : '—'),
    [piggy],
  )

  const onDeposit = async () => {
    if (!wallet.connected || !anchorWallet || !recipientPk) return
    const lamports = Math.floor(parseFloat(depositSol || '0') * LAMPORTS_PER_SOL)
    if (!Number.isFinite(lamports) || lamports <= 0) {
      toast('Enter a positive amount')
      return
    }
    try {
      setLoading(true)
      const name = (selectedName || PIGGY_DEFAULT_NAME).trim()
      const { sig } = await deposit(wallet, anchorWallet, connection, recipientPk, name, lamports)
      console.log('deposit tx:', sig)
      debouncedCurrent(600)
    } catch (e) {
      console.error(e)
      toast((e as unknown as Error).message ?? 'deposit failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="p-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-semibold mb-4">Gift to Piggybank</h1>

      {!connected && <p>Connect a wallet to begin.</p>}

      {connected && (
        <div className="space-y-4">
          {/* Recipient input */}
          <div className="rounded-xl border p-4 space-y-2">
            <div className="text-sm">Recipient address</div>
            <Input
              placeholder="Enter recipient's owner public key"
              value={recipientInput}
              onChange={(e) => setRecipientInput(e.target.value)}
            />
            <div className="flex gap-2">
              <Button
                className="mt-2 px-3 py-2 rounded-lg border"
                onClick={onLoadRecipient}
                disabled={!recipientPk || loading}
              >
                Load
              </Button>
              <Button
                className="mt-2 px-3 py-2 rounded-lg border"
                onClick={() => debouncedList(200)}
                disabled={!recipientPk || loading}
              >
                Refresh list
              </Button>
            </div>
            {!recipientPk && recipientInput.length > 0 && (
              <div className="text-xs text-red-600">Invalid public key!</div>
            )}
          </div>

          {/* Selection & PDA */}
          <div className="rounded-xl border p-4 space-y-3">
            <div className="text-sm text-gray-500">Piggybank for</div>
            <div className="font-mono break-all">{recipientPk?.toBase58() ?? '—'}</div>

            <div className="flex items-center gap-3 mt-2">
              <div className="text-sm text-gray-500">Select piggybank</div>
              <Select value={selectedName} onValueChange={(v) => setSelectedName(v)} disabled={piggies.length === 0}>
                <SelectTrigger className="w-56">
                  <SelectValue placeholder="Pick a piggybank" />
                </SelectTrigger>
                <SelectContent>
                  {piggies.length === 0 && (
                    <SelectItem value={PIGGY_DEFAULT_NAME}>{PIGGY_DEFAULT_NAME} (default)</SelectItem>
                  )}
                  {piggies.map((p) => (
                    <SelectItem key={p.name} value={p.name}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                className="px-3 py-2 rounded-lg border"
                onClick={() => debouncedCurrent(200)}
                disabled={!recipientPk || loading}
              >
                Refresh
              </Button>
            </div>

            <div className="text-sm text-gray-500 mt-2">Piggybank PDA</div>
            <div className="font-mono break-all">{pda?.toBase58() ?? '—'}</div>
          </div>

          {/* On-chain state */}
          <div className="rounded-xl border p-4">
            <div className="text-sm text-gray-500">On-chain state</div>
            {piggy ? (
              <ul className="mt-2 text-sm">
                <li>
                  name: <span className="font-medium">{selectedName}</span>
                </li>
                <li>
                  unlockTimestamp: {piggy.unlockTimestamp} ({unlockTime})
                </li>
                <li className="mt-2 font-medium">
                  Balance: {(piggyBalance / LAMPORTS_PER_SOL).toFixed(6)} SOL{' '}
                  <span className="text-gray-500">({piggyBalance} lamports)</span>
                </li>
                <li className="mt-1">
                  {secondsLeft === null ? (
                    <span className="text-gray-500">Countdown: —</span>
                  ) : isUnlocked ? (
                    <span className="text-green-600 font-medium">Unlocked</span>
                  ) : (
                    <span className="text-orange-600">Unlocks in {formatDurationSeconds(secondsLeft)}</span>
                  )}
                </li>
              </ul>
            ) : recipientPk ? (
              <div className="mt-2 text-sm">No Piggybank found for “{selectedName}”.</div>
            ) : (
              <div className="mt-2 text-sm">Enter a recipient and click Load.</div>
            )}
          </div>

          {/* Deposit */}
          <div className="rounded-xl border p-4 space-y-3">
            <div className="flex items-center gap-8 w-full">
              <div className="text-sm text-nowrap flex">Deposit to “{selectedName}”</div>
              <Input
                type="number"
                step="0.001"
                min="0"
                className="border rounded px-2 py-1"
                placeholder="SOL"
                value={depositSol}
                onChange={(e) => setDepositSol(e.target.value)}
              />
            </div>
            <div className="gap-2 w-76 justify-between flex">
              <Button
                className="px-3 py-2 rounded-lg border"
                onClick={onDeposit}
                disabled={loading || !recipientPk || !piggy}
              >
                Deposit to Piggybank
              </Button>
            </div>
            {!piggy && recipientPk && (
              <div className="text-xs text-gray-500">
                No piggybank named “{selectedName}” for this owner. Try a different name.
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
