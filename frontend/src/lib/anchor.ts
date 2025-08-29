import { Connection, PublicKey, SystemProgram } from '@solana/web3.js'
import { AnchorProvider, BN, Program, Idl, Wallet } from '@coral-xyz/anchor'
import idl from '@/idl/piggybank.json'
import { Piggybank } from '@/types/piggybank'
import { AnchorWallet, WalletContextState } from '@solana/wallet-adapter-react'
import { PIGGY_DEFAULT_NAME } from './utils'

export { BN, PublicKey, Wallet }

export const PROGRAM_ID = new PublicKey(process.env.NEXT_PUBLIC_PROGRAM_ID!)
export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL!
export const CLUSTER = process.env.NEXT_PUBLIC_CLUSTER ?? 'devnet'

export const getConnection = () => new Connection(RPC_URL, { commitment: 'confirmed' })

export const getProvider = (wallet: AnchorWallet, connection: Connection) => {
  return new AnchorProvider(connection, wallet, {
    commitment: 'confirmed',
    preflightCommitment: 'confirmed',
  })
}

export const getProgram = (wallet: AnchorWallet, connection: Connection) => {
  const provider = getProvider(wallet, connection)
  return new Program(idl as Idl, provider) as Program<Piggybank>
}

export const SYSTEM_PROGRAM = SystemProgram.programId

export const findPiggybankPda = (owner: PublicKey, name: string) =>
  PublicKey.findProgramAddressSync([Buffer.from('piggybank'), owner.toBuffer(), Buffer.from(name)], PROGRAM_ID)
