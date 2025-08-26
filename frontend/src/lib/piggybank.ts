import { BN, findPiggybankPda, getProgram, PublicKey, SYSTEM_PROGRAM, Wallet } from '@/lib/anchor'

export async function initialize(wallet: Wallet, unlockTimestamp: number) {
  const program = getProgram(wallet)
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

export async function deposit(wallet: Wallet, owner: PublicKey, lamports: number) {
  const program = getProgram(wallet)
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

export async function withdraw(wallet: Wallet) {
  const program = getProgram(wallet)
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

export async function getPiggybank(wallet: Wallet, owner: PublicKey) {
  const program = getProgram(wallet)
  const [pda] = findPiggybankPda(owner)

  try {
    const acc = await program.account.piggybank.fetch(pda)
    return { pda, acc }
  } catch (e) {
    return { pda, acc: null }
  }
}
