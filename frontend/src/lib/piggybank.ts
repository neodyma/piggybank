import { BN, findPiggybankPda, getProgram, PublicKey, SYSTEM_PROGRAM, Wallet } from '@/lib/anchor'
import { AnchorWallet, WalletContextState } from '@solana/wallet-adapter-react'
import { Connection } from '@solana/web3.js'
import { PIGGY_DEFAULT_NAME } from './utils'

export async function initialize(
  wallet: WalletContextState,
  anchorWallet: AnchorWallet,
  connection: Connection,
  unlockTimestamp: number,
  name: string = PIGGY_DEFAULT_NAME,
) {
  const program = getProgram(anchorWallet, connection)
  const owner = wallet.publicKey!
  const [pda] = findPiggybankPda(owner, name)

  const tx = await program.methods
    .initialize(new BN(unlockTimestamp), name)
    .accountsStrict({
      piggybank: pda,
      owner,
      systemProgram: SYSTEM_PROGRAM,
    })
    .transaction()

  tx.feePayer = owner

  const sig = await wallet.sendTransaction(tx, connection, {
    preflightCommitment: 'confirmed',
    skipPreflight: false,
  })

  return { sig, pda }
}

export async function deposit(
  wallet: WalletContextState,
  anchorWallet: AnchorWallet,
  connection: Connection,
  owner: PublicKey,
  name: string = PIGGY_DEFAULT_NAME,
  lamports: number,
) {
  const program = getProgram(anchorWallet, connection)
  const [pda] = findPiggybankPda(owner, name)

  const tx = await program.methods
    .deposit(new BN(lamports))
    .accountsStrict({
      piggybank: pda,
      payer: wallet.publicKey!,
      systemProgram: SYSTEM_PROGRAM,
    })
    .transaction()

  tx.feePayer = wallet.publicKey!

  const sig = await wallet.sendTransaction(tx, connection, {
    preflightCommitment: 'confirmed',
    skipPreflight: false,
  })

  return { sig, pda }
}

export async function withdraw(
  wallet: WalletContextState,
  anchorWallet: AnchorWallet,
  connection: Connection,
  name: string = PIGGY_DEFAULT_NAME,
) {
  const program = getProgram(anchorWallet, connection)
  const owner = wallet.publicKey!
  const [pda] = findPiggybankPda(owner, name)

  const tx = await program.methods
    .withdraw()
    .accountsStrict({
      piggybank: pda,
      owner,
      systemProgram: SYSTEM_PROGRAM,
    })
    .transaction()

  tx.feePayer = owner

  const sig = await wallet.sendTransaction(tx, connection, {
    preflightCommitment: 'confirmed',
    skipPreflight: false,
  })

  return { sig, pda }
}

export async function getPiggybank(
  wallet: WalletContextState,
  anchorWallet: AnchorWallet,
  connection: Connection,
  owner: PublicKey,
  name: string = PIGGY_DEFAULT_NAME,
) {
  const program = getProgram(anchorWallet, connection)
  const [pda] = findPiggybankPda(owner, name)

  try {
    const acc = await program.account.piggybank.fetch(pda)
    return { pda, acc }
  } catch (e) {
    return { pda, acc: null }
  }
}

export async function listPiggybanks(
  anchorWallet: AnchorWallet,
  connection: Connection,
  owner: PublicKey,
  opts: { withBalances?: boolean } = {},
): Promise<
  Array<{
    pda: PublicKey
    acc: {
      owner: PublicKey
      unlockTimestamp: number
      name: string
      bump: number
    }
    balanceLamports?: number
  }>
> {
  const program = getProgram(anchorWallet, connection)

  const results = await program.account.piggybank.all([{ memcmp: { offset: 8, bytes: owner.toBase58() } }])

  const rows = results.map((r) => ({
    pda: r.publicKey,
    acc: r.account,
    balanceLamports: 0,
  }))

  if (opts.withBalances && rows.length) {
    const infos = await connection.getMultipleAccountsInfo(
      rows.map((r) => r.pda),
      'confirmed',
    )
    rows.forEach((r, i) => {
      r.balanceLamports = infos[i]?.lamports ?? 0
    })
  }

  rows.sort((a, b) => {
    const an = a.acc.name || PIGGY_DEFAULT_NAME
    const bn = b.acc.name || PIGGY_DEFAULT_NAME
    return an.localeCompare(bn)
  })

  return rows
}

export async function hasDefaultPiggybank(anchorWallet: AnchorWallet, connection: Connection, owner: PublicKey) {
  const list = await listPiggybanks(anchorWallet, connection, owner)
  return list.some((x) => (x.acc.name || PIGGY_DEFAULT_NAME) === PIGGY_DEFAULT_NAME)
}
