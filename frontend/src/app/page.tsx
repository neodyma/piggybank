'use client'

import Splash from '@/components/splash'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BN, findPiggybankPda, Wallet } from '@/lib/anchor'
import { deposit, getPiggybank, initialize, withdraw } from '@/lib/piggybank'
import { formatDurationSeconds } from '@/lib/utils'
import { useAnchorWallet, useConnection, useWallet } from '@solana/wallet-adapter-react'
import { LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js'
import dayjs from 'dayjs'
import { useCallback, useEffect, useMemo, useState } from 'react'

export default function Home() {
  const [initialLoad, setInitialLoad] = useState(true)

  const wallet = useWallet()
  const [owner, setOwner] = useState<PublicKey | null>(null)
  const [piggy, setPiggy] = useState<Awaited<ReturnType<typeof getPiggybank>>['acc'] | null>(null)
  const [piggyBalance, setPiggyBalance] = useState(0)
  const [pda, setPda] = useState<PublicKey | null>(null)
  const [unlockISO, setUnlockISO] = useState('')
  const [depositSol, setDepositSol] = useState('')
  const [loading, setLoading] = useState(false)
  const connected = wallet.connected && wallet.publicKey

  const { connection } = useConnection()
  const anchorWallet = useAnchorWallet()

  useEffect(() => {
    if (!connected) {
      setOwner(null)
      setPiggy(null)
      setPda(null)
      return
    }
    const o = wallet.publicKey!
    setOwner(o)
    setPda(findPiggybankPda(o)[0])
  }, [connected, wallet.publicKey])

  const refresh = useCallback(async () => {
    if (!wallet.connected || !anchorWallet || !owner) return
    const { pda: nextPda, acc } = await getPiggybank(wallet, anchorWallet, connection, owner)
    setPiggy(acc)
    if (!pda || nextPda.toBase58() !== pda.toBase58()) setPda(nextPda)

    try {
      const info = await connection.getAccountInfo(nextPda, 'confirmed')
      setPiggyBalance(info?.lamports ?? 0)
    } catch {
      setPiggyBalance(0)
    }
  }, [wallet, anchorWallet, owner, connection, pda])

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

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!owner || !wallet.connected) {
        if (!cancelled) setInitialLoad(false)
        return
      }
      try {
        await refresh()
      } finally {
        if (!cancelled) setInitialLoad(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [owner, wallet.connected, refresh])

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

  const unlockTime = useMemo(() => {
    if (!piggy) return '-'
    return dayjs.unix(Number(piggy.unlockTimestamp)).format('YYYY-MM-DD HH:mm:ss')
  }, [piggy])

  const onInitialize = async () => {
    if (!wallet.connected || !anchorWallet) return
    try {
      setLoading(true)
      const ts = Math.floor(new Date(unlockISO).getTime() / 1000)
      const { sig } = await initialize(wallet, anchorWallet, connection, ts)
      console.log('initialize tx:', sig)
      const [optimisticPda, optimisticBump] = findPiggybankPda(wallet.publicKey!)
      setPda((prev) => (prev?.toBase58() === optimisticPda.toBase58() ? prev : optimisticPda))
      setPiggy({ owner: wallet.publicKey!, unlockTimestamp: new BN(ts), bump: optimisticBump })
      setTimeout(() => refresh(), 500)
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
      const lamports = Math.floor(parseFloat(depositSol) * LAMPORTS_PER_SOL)
      const { sig } = await deposit(wallet, anchorWallet, connection, owner, lamports)
      console.log('deposit tx:', sig)
      await refresh()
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
      const { sig } = await withdraw(wallet, anchorWallet, connection)
      console.log('withdraw tx:', sig)
      setPiggy(null)
      setPiggyBalance(0)
      setTimeout(() => refresh(), 1500)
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
          <div className="rounded-xl border p-4">
            <div className="text-sm text-gray-500">Owner</div>
            <div className="font-mono break-all">{owner?.toBase58()}</div>
            <div className="text-sm text-gray-500 mt-2">Piggybank PDA</div>
            <div className="font-mono break-all">{pda?.toBase58() ?? '-'}</div>
          </div>

          <div className="rounded-xl border p-4">
            <div className="text-sm text-gray-500">On-chain state</div>
            {piggy ? (
              <ul className="mt-2 text-sm">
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
                    <span className="text-gray-500">Countdown: —</span>
                  ) : isUnlocked ? (
                    <span className="text-green-600 font-medium">Unlocked</span>
                  ) : (
                    <span className="text-orange-600">Unlocks in {formatDurationSeconds(secondsLeft)}</span>
                  )}
                </li>
              </ul>
            ) : (
              <div className="mt-2 text-sm">No Piggybank yet.</div>
            )}
            <Button className="mt-3 px-3 py-2 rounded-lg border" onClick={refresh} disabled={loading}>
              Refresh
            </Button>
          </div>

          {!piggy && (
            <div className="rounded-xl border p-4 space-y-2">
              <div className="text-sm">Set unlock time (local timezone):</div>
              <Input
                type="datetime-local"
                className="border rounded px-2 py-1"
                value={unlockISO}
                onChange={(e) => setUnlockISO(e.target.value)}
              />
              <div>
                <Button
                  className="mt-2 px-3 py-2 rounded-lg border"
                  onClick={onInitialize}
                  disabled={!unlockISO || loading}
                >
                  Initialize
                </Button>
              </div>
            </div>
          )}

          {piggy && (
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
                <Button className="px-3 py-2 rounded-lg border grow" onClick={onDeposit} disabled={loading}>
                  Deposit
                </Button>
                <Button className="px-3 py-2 rounded-lg border" onClick={onWithdraw} disabled={loading || !isUnlocked}>
                  Withdraw All & Close
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
      <Splash show={initialLoad} />
    </main>
  )
}
