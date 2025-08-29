import * as anchor from "@coral-xyz/anchor"
import { Program, BN } from "@coral-xyz/anchor"
import {
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
} from "@solana/web3.js"
import chai from "chai"
import chaiAsPromised from "chai-as-promised"
chai.use(chaiAsPromised)
import { expect } from "chai"
import { Piggybank } from "../target/types/piggybank"
import { SYSTEM_PROGRAM_ID } from "@coral-xyz/anchor/dist/cjs/native/system"

const PIGGY_DEFAULT_NAME = "main"

describe("piggybank", () => {
  const finalize = async (tx: () => Promise<string>) => {
    const sig = await tx()
    await connection.confirmTransaction(sig, "finalized")
    return sig
  }

  const provider = anchor.AnchorProvider.env()
  anchor.setProvider(provider)
  const connection = provider.connection

  const program = anchor.workspace.piggybank as Program<Piggybank>

  const findPda = (owner: PublicKey, name = PIGGY_DEFAULT_NAME) =>
    PublicKey.findProgramAddressSync(
      [Buffer.from("piggybank"), owner.toBuffer(), Buffer.from(name)],
      program.programId
    )

  const isLocalnet = /(^|\/\/)(localhost|127\.0\.0\.1)(:|\/|$)/i.test(
    connection.rpcEndpoint
  )

  const airdrop = isLocalnet
    ? async (pubkey: PublicKey, sol = 0.2) => {
        const sig = await connection.requestAirdrop(
          pubkey,
          sol * LAMPORTS_PER_SOL
        )
        await connection.confirmTransaction(sig, "confirmed")
        console.log(`        Airdrop ${sol} SOL to ${pubkey.toBase58()}`)
      }
    : async (pubkey: PublicKey, sol = 0.02) => {
        const lamps = Math.floor(sol * LAMPORTS_PER_SOL)
        const tx = new anchor.web3.Transaction().add(
          SystemProgram.transfer({
            fromPubkey: provider.wallet.publicKey,
            toPubkey: pubkey,
            lamports: lamps,
          })
        )
        tx.feePayer = provider.wallet.publicKey
        const sig = await provider.sendAndConfirm(tx, [], {
          commitment: "confirmed",
          preflightCommitment: "confirmed",
          skipPreflight: false,
        })
        await connection.confirmTransaction(sig, "finalized")
        console.log(`        Funded ${sol} SOL to ${pubkey.toBase58()}`)
      }

  const now = () => Math.floor(Date.now() / 1000)

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

  it("initialize (happy): creates PDA with correct fields", async () => {
    const owner = Keypair.generate()
    await airdrop(owner.publicKey)

    const [pda] = findPda(owner.publicKey)
    const unlockTs = now() + 60

    console.log(
      `        Creating Piggybank PDA: ${pda.toBase58()} unlockTs = ${unlockTs}`
    )

    await program.methods
      .initialize(new BN(unlockTs), PIGGY_DEFAULT_NAME)
      .accountsStrict({
        piggybank: pda,
        owner: owner.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([owner])
      .rpc()

    const ownerBalance = await connection.getBalance(
      owner.publicKey,
      "confirmed"
    )
    const pdaBalance = await connection.getBalance(pda, "confirmed")
    console.log(`        Owner balance after init: ${ownerBalance}`)
    console.log(`        PDA balance: ${pdaBalance}`)

    const acc = await program.account.piggybank.fetch(pda)
    console.log("        Fetched Piggybank:", acc)

    expect(acc.owner.toBase58()).to.eq(owner.publicKey.toBase58())
    expect(Number(acc.unlockTimestamp)).to.eq(unlockTs)
    expect(typeof acc.bump).to.eq("number")
  })

  it("initialize (unhappy): past unlock timestamp rejected", async () => {
    const owner = Keypair.generate()
    await airdrop(owner.publicKey)

    const [pda] = findPda(owner.publicKey)
    const past = now() - 10
    console.log(`        Trying init with past unlockTs = ${past}`)

    await expect(
      program.methods
        .initialize(new BN(past), PIGGY_DEFAULT_NAME)
        .accountsStrict({
          piggybank: pda,
          owner: owner.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([owner])
        .rpc()
    ).to.be.rejected
  })

  it("initialize (unhappy): duplicate init on same seeds fails", async () => {
    const owner = Keypair.generate()
    await airdrop(owner.publicKey)

    const [pda] = findPda(owner.publicKey)
    const unlockTs = now() + 60
    console.log(`        Initializing once for PDA: ${pda.toBase58()}`)

    await program.methods
      .initialize(new BN(unlockTs), PIGGY_DEFAULT_NAME)
      .accountsStrict({
        piggybank: pda,
        owner: owner.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([owner])
      .rpc()

    console.log("        Trying init again")
    await expect(
      program.methods
        .initialize(new BN(unlockTs + 60), PIGGY_DEFAULT_NAME)
        .accountsStrict({
          piggybank: pda,
          owner: owner.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([owner])
        .rpc()
    ).to.be.rejected
  })

  it("initialize (unhappy): rejects empty name", async () => {
    const owner = Keypair.generate()
    await airdrop(owner.publicKey)

    const EMPTY = ""
    const [pda] = findPda(owner.publicKey, EMPTY)
    const unlockTs = now() + 60

    await expect(
      program.methods
        .initialize(new BN(unlockTs), EMPTY)
        .accountsStrict({
          piggybank: pda,
          owner: owner.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([owner])
        .rpc()
    ).to.be.rejected
  })

  it("initialize/deposit (happy): two piggybanks with different names for the same owner", async () => {
    const owner = Keypair.generate()
    await airdrop(owner.publicKey)

    const NAME_A = PIGGY_DEFAULT_NAME
    const NAME_B = "holiday"

    const [pdaA] = findPda(owner.publicKey, NAME_A)
    const [pdaB] = findPda(owner.publicKey, NAME_B)

    const tsA = now() + 300
    const tsB = now() + 600

    await program.methods
      .initialize(new BN(tsA), NAME_A)
      .accountsStrict({
        piggybank: pdaA,
        owner: owner.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([owner])
      .rpc()

    await program.methods
      .initialize(new BN(tsB), NAME_B)
      .accountsStrict({
        piggybank: pdaB,
        owner: owner.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([owner])
      .rpc()

    const payer = provider.wallet as anchor.Wallet

    const amtA = Math.floor(0.00021 * LAMPORTS_PER_SOL)
    const amtB = Math.floor(0.00031 * LAMPORTS_PER_SOL)

    await finalize(() =>
      program.methods
        .deposit(new BN(amtA))
        .accountsStrict({
          piggybank: pdaA,
          payer: (payer as any).publicKey,
          systemProgram: SystemProgram.programId,
        })
        .rpc()
    )

    await finalize(() =>
      program.methods
        .deposit(new BN(amtB))
        .accountsStrict({
          piggybank: pdaB,
          payer: (payer as any).publicKey,
          systemProgram: SystemProgram.programId,
        })
        .rpc()
    )

    const accA = await program.account.piggybank.fetch(pdaA)
    const accB = await program.account.piggybank.fetch(pdaB)

    expect(accA.owner.toBase58()).to.eq(owner.publicKey.toBase58())
    expect(accB.owner.toBase58()).to.eq(owner.publicKey.toBase58())
    expect(accA.name).to.eq(NAME_A)
    expect(accB.name).to.eq(NAME_B)
  })

  it("deposit (happy): increases PDA balance", async () => {
    const owner = Keypair.generate()
    const payer = provider.wallet as anchor.Wallet
    await airdrop(owner.publicKey)

    const [pda] = findPda(owner.publicKey)
    const unlockTs = now() + 300

    await program.methods
      .initialize(new BN(unlockTs), PIGGY_DEFAULT_NAME)
      .accountsStrict({
        piggybank: pda,
        owner: owner.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([owner])
      .rpc()

    const before = await connection.getBalance(pda, "finalized")
    const payerBefore = await connection.getBalance(
      payer.publicKey,
      "finalized"
    )
    const amount = 0.00025 * LAMPORTS_PER_SOL
    console.log(
      `        PDA balance before: ${before}, Payer balance before: ${payerBefore}, deposit: ${amount}`
    )

    await finalize(() =>
      program.methods
        .deposit(new BN(Math.floor(amount)))
        .accountsStrict({
          piggybank: pda,
          payer: (payer as any).publicKey,
          systemProgram: SystemProgram.programId,
        })
        .rpc()
    )

    const after = await connection.getBalance(pda, "finalized")
    const payerAfter = await connection.getBalance(payer.publicKey, "finalized")
    console.log(
      `        PDA balance after: ${after}, Payer balance after: ${payerAfter}`
    )

    expect(after).to.be.gte(before + Math.floor(amount))
  })

  it("deposit (unhappy): rejects after piggybank was closed", async () => {
    const owner = Keypair.generate()
    await airdrop(owner.publicKey)

    const [pda] = findPda(owner.publicKey)
    const unlockTs = now() + 1

    await finalize(() =>
      program.methods
        .initialize(new BN(unlockTs), PIGGY_DEFAULT_NAME)
        .accountsStrict({
          piggybank: pda,
          owner: owner.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([owner])
        .rpc()
    )

    await new Promise((r) => setTimeout(r, 1200))

    await finalize(() =>
      program.methods
        .withdraw()
        .accountsStrict({
          piggybank: pda,
          owner: owner.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([owner])
        .rpc()
    )

    await expect(
      finalize(() =>
        program.methods
          .deposit(new BN(1000))
          .accountsStrict({
            piggybank: pda,
            payer: (provider.wallet as any).publicKey,
            systemProgram: SystemProgram.programId,
          })
          .rpc()
      )
    ).to.be.rejected
  })

  it("withdraw (happy): unlocked — closes PDA and sends all lamports to owner", async () => {
    const owner = Keypair.generate()
    await airdrop(owner.publicKey)

    const [pda] = findPda(owner.publicKey)
    const unlockTs = now() + 10

    await program.methods
      .initialize(new BN(unlockTs), PIGGY_DEFAULT_NAME)
      .accountsStrict({
        piggybank: pda,
        owner: owner.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([owner])
      .rpc()

    const depositLamports = 0.0015 * LAMPORTS_PER_SOL
    console.log(`        Depositing ${depositLamports} to ${pda.toBase58()}`)

    await finalize(() =>
      program.methods
        .deposit(new BN(Math.floor(depositLamports)))
        .accountsStrict({
          piggybank: pda,
          payer: (provider.wallet as any).publicKey,
          systemProgram: SystemProgram.programId,
        })
        .rpc()
    )

    const before = await connection.getBalance(owner.publicKey, "finalized")
    const pdaBefore = await connection.getBalance(pda, "finalized")
    console.log(
      `        Owner before withdraw: ${before}, PDA before withdraw: ${pdaBefore}`
    )

    console.log("        Trying withdraw and close")

    await finalize(() =>
      program.methods
        .withdraw()
        .accountsStrict({
          piggybank: pda,
          owner: owner.publicKey,
          systemProgram: SYSTEM_PROGRAM_ID,
        })
        .signers([owner])
        .rpc()
    )

    const after = await connection.getBalance(owner.publicKey, "finalized")
    const info = await connection.getAccountInfo(pda, "finalized")
    console.log(`        Owner after withdraw: ${after}`)
    console.log("        PDA after withdraw:", info)

    expect(info).to.be.null
  })

  it("withdraw (happy): closes with no deposits", async () => {
    const owner = Keypair.generate()
    await airdrop(owner.publicKey)

    const [pda] = findPda(owner.publicKey)
    const unlockTs = now() + 2

    await finalize(() =>
      program.methods
        .initialize(new BN(unlockTs), PIGGY_DEFAULT_NAME)
        .accountsStrict({
          piggybank: pda,
          owner: owner.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([owner])
        .rpc()
    )

    await new Promise((r) => setTimeout(r, 2500))

    await finalize(() =>
      program.methods
        .withdraw()
        .accountsStrict({
          piggybank: pda,
          owner: owner.publicKey,
          systemProgram: SYSTEM_PROGRAM_ID,
        })
        .signers([owner])
        .rpc()
    )

    const info = await connection.getAccountInfo(pda, "finalized")
    const closed =
      info === null || (info.lamports === 0 && info.data.length === 0) // devnet workaround

    expect(closed).to.be.true
  })

  it("withdraw (unhappy): locked — rejects before unlock time", async () => {
    const owner = Keypair.generate()
    await airdrop(owner.publicKey)

    const [pda] = findPda(owner.publicKey)
    const unlockTs = now() + 10_000_000

    console.log(`        Locked Piggybank until ${unlockTs}`)

    await finalize(() =>
      program.methods
        .initialize(new BN(unlockTs), PIGGY_DEFAULT_NAME)
        .accountsStrict({
          piggybank: pda,
          owner: owner.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([owner])
        .rpc()
    )

    console.log(`        Trying withdraw before unlock at ${now()}`)
    await expect(
      program.methods
        .withdraw()
        .accountsStrict({
          piggybank: pda,
          owner: owner.publicKey,
          systemProgram: SYSTEM_PROGRAM_ID,
        })
        .signers([owner])
        .rpc()
    ).to.be.rejected

    const info = await connection.getAccountInfo(pda, "finalized")

    console.log("        PDA still exists:", !!info)
    expect(info).to.not.be.null
  })

  it("withdraw (unhappy): non-owner signer cannot withdraw/close", async () => {
    const owner = Keypair.generate()
    const other = Keypair.generate()
    await airdrop(owner.publicKey)
    await airdrop(other.publicKey, 0.01)

    const [pda] = findPda(owner.publicKey)
    const unlockTs = now() + 10
    console.log(
      `        Piggybank owner: ${owner.publicKey.toBase58()} other: ${other.publicKey.toBase58()}`
    )

    await finalize(() =>
      program.methods
        .initialize(new BN(unlockTs), PIGGY_DEFAULT_NAME)
        .accountsStrict({
          piggybank: pda,
          owner: owner.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([owner])
        .rpc()
    )

    console.log("        Other trying withdraw")
    await expect(
      program.methods
        .withdraw()
        .accountsStrict({
          piggybank: pda,
          owner: other.publicKey,
          systemProgram: SYSTEM_PROGRAM_ID,
        })
        .signers([other])
        .rpc()
    ).to.be.rejected

    const info = await connection.getAccountInfo(pda, "confirmed")
    expect(info).to.not.be.null
  })
})
