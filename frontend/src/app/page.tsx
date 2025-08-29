'use client'

import Splash from '@/components/splash'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { BN } from '@/lib/anchor'
import { deposit, getPiggybank, initialize, listPiggybanks, withdraw } from '@/lib/piggybank'
import { formatDurationSeconds, PIGGY_DEFAULT_NAME } from '@/lib/utils'
import { useAnchorWallet, useConnection, useWallet } from '@solana/wallet-adapter-react'
import { LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js'
import dayjs from 'dayjs'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

type ListedPiggy = {
  name: string
  unlockTimestamp: number
  bump: number
  pda: PublicKey
}

export default function Home() {
  const [initialLoad, setInitialLoad] = useState(true)

  const wallet = useWallet()
  const { connection } = useConnection()
  const anchorWallet = useAnchorWallet()

  const connected = wallet.connected && wallet.publicKey
  const [owner, setOwner] = useState<PublicKey | null>(null)

  // list of piggy banks
  const [piggies, setPiggies] = useState<ListedPiggy[]>([])
  const [selectedName, setSelectedName] = useState<string>(PIGGY_DEFAULT_NAME)

  // currently selected piggy bank
  const [pda, setPda] = useState<PublicKey | null>(null)
  const [piggy, setPiggy] = useState<{ owner: PublicKey; unlockTimestamp: BN; bump: number } | null>(null)
  const [piggyBalance, setPiggyBalance] = useState(0)

  const [unlockISO, setUnlockISO] = useState('')
  const [newName, setNewName] = useState('')
  const [depositSol, setDepositSol] = useState('')
  const [loading, setLoading] = useState(false)

  // we are hitting rpc limits so we need to group requests and debounce
  const listInFlightRef = useRef<Promise<void> | null>(null)
  const currentInFlightRef = useRef<Promise<void> | null>(null)
  const currentDebounceRef = useRef<number | null>(null)
  const listDebounceRef = useRef<number | null>(null)

  const isVisible = () => document.visibilityState === 'visible'

  const debounce = (fn: () => void, ms: number, ref: React.RefObject<number | null>) => {
    if (ref.current) window.clearTimeout(ref.current)
    ref.current = window.setTimeout(() => {
      ref.current = null
      fn()
    }, ms)
  }

  useEffect(() => {
    if (!connected) {
      setOwner(null)
      setPiggy(null)
      setPda(null)
      setPiggies([])
      setSelectedName(PIGGY_DEFAULT_NAME)
      return
    }
    setOwner(wallet.publicKey)
  }, [connected, wallet.publicKey])

  const refreshList = useCallback(async () => {
    if (!wallet.connected || !anchorWallet || !owner) return
    if (!isVisible()) return

    if (listInFlightRef.current) {
      await listInFlightRef.current
      return
    }

    listInFlightRef.current = (async () => {
      const list = await listPiggybanks(anchorWallet, connection, owner)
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
  }, [wallet.connected, anchorWallet, connection, owner, selectedName])

  const debouncedList = useCallback(
    (ms = 700) => debounce(() => void refreshList(), ms, listDebounceRef),
    [refreshList],
  )

  const refreshCurrent = useCallback(async () => {
    if (!wallet.connected || !anchorWallet || !owner) return
    if (!isVisible()) return
    const name = (selectedName || PIGGY_DEFAULT_NAME).trim()

    if (currentInFlightRef.current) {
      await currentInFlightRef.current
      return
    }

    currentInFlightRef.current = (async () => {
      const { pda: nextPda, acc } = await getPiggybank(wallet, anchorWallet, connection, owner, name)
      setPda(nextPda)

      setPiggy(
        acc ? { owner: acc.owner as PublicKey, unlockTimestamp: new BN(acc.unlockTimestamp), bump: acc.bump } : null,
      )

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
  }, [wallet.connected, anchorWallet, connection, owner, selectedName, wallet])

  const debouncedCurrent = useCallback(
    (ms = 600) => debounce(() => void refreshCurrent(), ms, currentDebounceRef),
    [refreshCurrent],
  )

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!owner || !wallet.connected || !anchorWallet) {
        if (!cancelled) setInitialLoad(false)
        return
      }
      try {
        await refreshList()
        await refreshCurrent()
      } finally {
        if (!cancelled) setInitialLoad(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [owner, wallet.connected, anchorWallet, refreshList, refreshCurrent])

  useEffect(() => {
    if (!owner || !wallet.connected || !anchorWallet) return
    debouncedCurrent(500)
  }, [selectedName, owner, wallet.connected, anchorWallet, debouncedCurrent])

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
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVis)
      unsubscribe()
    }
  }, [connection, pda])

  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  useEffect(() => {
    if (!piggy) {
      setSecondsLeft(null)
      return
    }
    const target = Number(piggy.unlockTimestamp)
    const tick = () => {
      const now = Math.floor(Date.now() / 1000)
      setSecondsLeft(Math.max(0, target - now))
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [piggy])

  const isUnlocked = secondsLeft !== null && secondsLeft <= 0

  const onInitialize = async () => {
    if (!wallet.connected || !anchorWallet) return
    try {
      setLoading(true)
      const ts = Math.floor(new Date(unlockISO).getTime() / 1000)
      const name = (newName || PIGGY_DEFAULT_NAME).trim()

      const { sig, pda: createdPda } = await initialize(wallet, anchorWallet, connection, ts, name)
      console.log('initialize tx:', sig)

      setPiggies((prev) => {
        if (prev.some((p) => p.name === name)) return prev
        return [...prev, { name, unlockTimestamp: ts, bump: 0, pda: createdPda }].sort((a, b) =>
          a.name.localeCompare(b.name),
        )
      })

      setSelectedName(name)

      setPda(createdPda)
      setPiggy({ owner: wallet.publicKey!, unlockTimestamp: new BN(ts), bump: 0 })

      debouncedCurrent(800)
    } catch (e) {
      console.error(e)
      alert((e as unknown as Error).message ?? 'initialize failed')
    } finally {
      setLoading(false)
    }
  }

  const onDeposit = async () => {
    if (!wallet.connected || !anchorWallet || !owner) return
    try {
      setLoading(true)
      const lamports = Math.floor(parseFloat(depositSol || '0') * LAMPORTS_PER_SOL)
      if (!lamports || lamports <= 0) {
        alert('Enter a positive amount')
        return
      }
      const name = (selectedName || PIGGY_DEFAULT_NAME).trim()
      const { sig } = await deposit(wallet, anchorWallet, connection, owner, name, lamports)
      console.log('deposit tx:', sig)
      debouncedCurrent(600)
    } catch (e) {
      console.error(e)
      alert((e as unknown as Error).message ?? 'deposit failed')
    } finally {
      setLoading(false)
    }
  }

  const onWithdraw = async () => {
    if (!wallet.connected || !anchorWallet) return
    try {
      setLoading(true)
      const name = (selectedName || PIGGY_DEFAULT_NAME).trim()
      const { sig } = await withdraw(wallet, anchorWallet, connection, name)
      console.log('withdraw tx:', sig)

      setPiggies((prev) => prev.filter((p) => p.name !== name))
      setPiggy(null)
      setPiggyBalance(0)

      setSelectedName((prevName) => {
        const remaining = piggies.filter((p) => p.name !== prevName)
        return remaining[0]?.name ?? PIGGY_DEFAULT_NAME
      })

      debouncedList(900)
      debouncedCurrent(1100)
    } catch (e) {
      console.error(e)
      alert((e as unknown as Error).message ?? 'withdraw failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="p-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-semibold mb-4">Piggybank</h1>

      {!connected && <p>Connect a wallet to begin.</p>}

      {connected && (
        <div className="space-y-4">
          {/* Selection & overview */}
          <div className="rounded-xl border p-4 space-y-3">
            <div className="text-sm text-gray-500">Owner</div>
            <div className="font-mono break-all">{owner?.toBase58()}</div>

            <div className="flex items-center gap-3 mt-2">
              <div className="text-sm text-gray-500">Select piggybank</div>
              <Select value={selectedName} onValueChange={(v) => setSelectedName(v)}>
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

              <Button className="px-3 py-2 rounded-lg border" onClick={() => debouncedList(200)} disabled={loading}>
                Refresh list
              </Button>
            </div>

            <div className="text-sm text-gray-500 mt-2">Piggybank PDA</div>
            <div className="font-mono break-all">{pda?.toBase58() ?? '-'}</div>
          </div>

          {/* On-chain state of selected */}
          <div className="rounded-xl border p-4">
            <div className="text-sm text-gray-500">On-chain state</div>
            {piggy ? (
              <ul className="mt-2 text-sm">
                <li>
                  name: <span className="font-medium">{selectedName}</span>
                </li>
                <li>
                  {'unlock time: '}
                  {dayjs.unix(Number(piggy.unlockTimestamp)).format('YYYY-MM-DD HH:mm:ss')} (timestamp{' '}
                  {Number(piggy.unlockTimestamp)})
                </li>
                <li>bump: {piggy.bump}</li>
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
            ) : (
              <div className="mt-2 text-sm">No Piggybank found for “{selectedName}”.</div>
            )}
            <Button
              className="mt-3 px-3 py-2 rounded-lg border"
              onClick={() => debouncedCurrent(200)}
              disabled={loading}
            >
              Refresh
            </Button>
          </div>

          {/* Deposit / Withdraw */}
          <div className="rounded-xl border p-4 space-y-3">
            <div className="flex items-center gap-8 w-full">
              <div className="text-sm flex text-nowrap">Deposit to “{selectedName}”</div>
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
            <div className="gap-2 w-76 justify-self-start flex">
              <Button className="px-3 py-2 rounded-lg border grow" onClick={onDeposit} disabled={loading || !piggy}>
                Deposit
              </Button>
              <Button
                className="px-3 py-2 rounded-lg border"
                onClick={onWithdraw}
                disabled={loading || !piggy || !isUnlocked}
                variant={'destructive'}
              >
                Withdraw All & Close
              </Button>
            </div>
          </div>

          {/* Create new */}
          <div className="rounded-xl border p-4 space-y-3">
            <div className="text-sm font-medium">Create new piggybank</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="text-xs text-gray-500 mb-1">Name (optional, default “{PIGGY_DEFAULT_NAME}”)</div>
                <Input
                  placeholder="Give your piggybank a name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <div>
                <div className="text-xs text-gray-500 mb-1">Unlock time (local timezone)</div>
                <Input type="datetime-local" value={unlockISO} onChange={(e) => setUnlockISO(e.target.value)} />
              </div>
            </div>
            <Button className="px-3 py-2 rounded-lg border" onClick={onInitialize} disabled={!unlockISO || loading}>
              Create piggybank
            </Button>
          </div>
        </div>
      )}
      <Splash show={initialLoad} />
    </main>
  )
}
