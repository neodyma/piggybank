import { BN, findPiggybankPda, getProgram, PublicKey, SYSTEM_PROGRAM, Wallet } from '@/lib/anchor'
import { AnchorWallet, WalletContextState } from '@solana/wallet-adapter-react'
import { Connection } from '@solana/web3.js'

export async function initialize(
  wallet: WalletContextState,
  anchorWallet: AnchorWallet,
  connection: Connection,
  unlockTimestamp: number,
) {
  const program = getProgram(anchorWallet, connection)
  const owner = wallet.publicKey!
  const [pda] = findPiggybankPda(owner)

  const tx = await program.methods
    .initialize(new BN(unlockTimestamp))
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
  lamports: number,
) {
  const program = getProgram(anchorWallet, connection)
  const [pda] = findPiggybankPda(owner)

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

export async function withdraw(wallet: WalletContextState, anchorWallet: AnchorWallet, connection: Connection) {
  const program = getProgram(anchorWallet, connection)
  const owner = wallet.publicKey!
  const [pda] = findPiggybankPda(owner)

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
) {
  const program = getProgram(anchorWallet, connection)
  const [pda] = findPiggybankPda(owner)

  try {
    const acc = await program.account.piggybank.fetch(pda)
    return { pda, acc }
  } catch (e) {
    return { pda, acc: null }
  }
}
