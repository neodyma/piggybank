'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { findPiggybankPda, Wallet } from '@/lib/anchor'
import { deposit, getPiggybank } from '@/lib/piggybank'
import { formatDurationSeconds } from '@/lib/utils'
import { useAnchorWallet, useConnection, useWallet } from '@solana/wallet-adapter-react'
import { LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js'
import dayjs from 'dayjs'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

function tryParsePubkey(v: string): PublicKey | null {
  try {
    return new PublicKey(v.trim())
  } catch {
    return null
  }
}

export default function GiftPage() {
  const wallet = useWallet()
  const connected = wallet.connected && wallet.publicKey
  const { connection } = useConnection()
  const anchorWallet = useAnchorWallet()

  const [recipientInput, setRecipientInput] = useState<string>('')
  const [recipientPk, setRecipientPk] = useState<PublicKey | null>(null)
  const [pda, setPda] = useState<PublicKey | null>(null)
  const [piggy, setPiggy] = useState<Awaited<ReturnType<typeof getPiggybank>>['acc'] | null>(null)
  const [piggyBalance, setPiggyBalance] = useState(0)

  const [depositSol, setDepositSol] = useState('')
  const [loading, setLoading] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  const isUnlocked = secondsLeft !== null && secondsLeft <= 0

  useEffect(() => {
    const pk = tryParsePubkey(recipientInput)
    setRecipientPk(pk)
    setPda(pk ? findPiggybankPda(pk)[0] : null)
    setPiggy(null)
    setPiggyBalance(0)
    setSecondsLeft(null)
  }, [recipientInput])

  const refresh = useCallback(async () => {
    if (!wallet.connected || !anchorWallet || !recipientPk) return
    const { pda: nextPda, acc } = await getPiggybank(wallet, anchorWallet, connection, recipientPk)
    setPiggy(acc)
    if (!pda || nextPda.toBase58() !== pda.toBase58()) setPda(nextPda)

    try {
      const info = await connection.getAccountInfo(nextPda, 'confirmed')
      setPiggyBalance(info?.lamports ?? 0)
    } catch {
      setPiggyBalance(0)
    }
  }, [wallet, anchorWallet, recipientPk, connection, pda])

  useEffect(() => {
    if (!recipientPk || !connected) return
    void refresh()
  }, [recipientPk, connected, refresh])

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
      if (document.visibilityState === 'visible') {
        subscribe()
      } else {
        unsubscribe()
      }
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVis)
    }
    if (typeof document === 'undefined' || document.visibilityState === 'visible') {
      subscribe()
    }

    return () => {
      stopped = true
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVis)
      }
      unsubscribe()
    }
  }, [connection, pda])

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

  const unlockTime = piggy ? dayjs.unix(Number(piggy.unlockTimestamp)).format('YYYY-MM-DD HH:mm:ss') : '-'

  const onDeposit = async () => {
    if (!wallet.connected || !anchorWallet || !recipientPk) return
    const lamports = Math.floor(parseFloat(depositSol || '0') * LAMPORTS_PER_SOL)
    if (!Number.isFinite(lamports) || lamports <= 0) {
      toast('Enter a positive amount')
      return
    }
    try {
      setLoading(true)
      const { sig } = await deposit(wallet, anchorWallet, connection, recipientPk, lamports)
      console.log('deposit tx:', sig)
      await refresh()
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
          <div className="rounded-xl border p-4 space-y-2">
            <div className="text-sm">Recipient address</div>
            <Input
              placeholder="Enter recipient's owner public key"
              value={recipientInput}
              onChange={(e) => setRecipientInput(e.target.value)}
            />
            <Button
              className="mt-2 px-3 py-2 rounded-lg border"
              onClick={refresh}
              disabled={!recipientPk || loading}
              title={!recipientPk ? 'Enter a valid public key' : 'Load piggybank'}
            >
              Load
            </Button>
            {!recipientPk && recipientInput.length > 0 && (
              <div className="text-xs text-red-600">Invalid public key!</div>
            )}
          </div>

          <div className="rounded-xl border p-4">
            <div className="text-sm text-gray-500">Piggybank for</div>
            <div className="font-mono break-all">{recipientPk?.toBase58() ?? '—'}</div>
            <div className="text-sm text-gray-500 mt-2">Piggybank PDA</div>
            <div className="font-mono break-all">{pda?.toBase58() ?? '—'}</div>

            <div className="mt-4 text-sm">
              {piggy ? (
                <ul className="mt-2">
                  <li>
                    unlockTimestamp: {Number(piggy.unlockTimestamp)} ({unlockTime})
                  </li>
                  <li>bump: {piggy.bump}</li>
                  <li className="mt-2 font-medium">
                    Balance: {(piggyBalance / LAMPORTS_PER_SOL).toFixed(6)} SOL{' '}
                    <span className="text-gray-500">({piggyBalance} lamports)</span>
                  </li>
                  <li className="mt-1">
                    {secondsLeft === null ? (
                      <span className="text-gray-500">Countdown: --</span>
                    ) : isUnlocked ? (
                      <span className="text-green-600 font-medium">Unlocked</span>
                    ) : (
                      <span className="text-orange-600">Unlocks in {formatDurationSeconds(secondsLeft)}</span>
                    )}
                  </li>
                </ul>
              ) : recipientPk ? (
                <div className="mt-2 text-sm">No Piggybank initialized for this owner.</div>
              ) : (
                <div className="mt-2 text-sm">Enter a recipient and click Load.</div>
              )}
            </div>

            <Button className="mt-3 px-3 py-2 rounded-lg border" onClick={refresh} disabled={!recipientPk || loading}>
              Refresh
            </Button>
          </div>

          <div className="rounded-xl border p-4 space-y-3">
            <div className="flex items-center gap-8 w-76">
              <div className="text-sm">Deposit</div>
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
                className="px-3 py-2 rounded-lg border grow"
                onClick={onDeposit}
                disabled={loading || !recipientPk || !piggy}
                title={!recipientPk ? 'Enter a valid recipient' : !piggy ? 'Piggybank not initialized' : 'Deposit'}
              >
                Deposit to Piggybank
              </Button>
            </div>
            {!piggy && recipientPk && (
              <div className="text-xs text-gray-500">
                The owner hasnt initialized a Piggybank yet, so you cant deposit.
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
