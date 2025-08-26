import { BN, findPiggybankPda, getProgram, PublicKey, SYSTEM_PROGRAM, Wallet } from '@/lib/anchor'
import { Connection } from '@solana/web3.js'

export async function initialize(wallet: Wallet, connection: Connection, unlockTimestamp: number) {
  const program = getProgram(wallet, connection)
  const owner = wallet.publicKey
  const [pda] = findPiggybankPda(owner)

  const sig = await program.methods
    .initialize(new BN(unlockTimestamp))
    .accountsStrict({
      piggybank: pda,
      owner,
      systemProgram: SYSTEM_PROGRAM,
    })
    .rpc()

  return { sig, pda }
}

export async function deposit(wallet: Wallet, connection: Connection, owner: PublicKey, lamports: number) {
  const program = getProgram(wallet, connection)
  const [pda] = findPiggybankPda(owner)

  const sig = await program.methods
    .deposit(new BN(lamports))
    .accountsStrict({
      piggybank: pda,
      payer: wallet.publicKey,
      systemProgram: SYSTEM_PROGRAM,
    })
    .rpc()

  return { sig, pda }
}

export async function withdraw(wallet: Wallet, connection: Connection) {
  const program = getProgram(wallet, connection)
  const owner = wallet.publicKey
  const [pda] = findPiggybankPda(owner)

  const sig = await program.methods
    .withdraw()
    .accountsStrict({
      piggybank: pda,
      owner,
      systemProgram: SYSTEM_PROGRAM,
    })
    .rpc()

  return { sig, pda }
}

export async function getPiggybank(wallet: Wallet, connection: Connection, owner: PublicKey) {
  const program = getProgram(wallet, connection)
  const [pda] = findPiggybankPda(owner)

  try {
    const acc = await program.account.piggybank.fetch(pda)
    return { pda, acc }
  } catch (e) {
    return { pda, acc: null }
  }
}
