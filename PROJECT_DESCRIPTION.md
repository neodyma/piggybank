# Project Description

**Deployed Frontend URL:** https://piggybank.neodyma.eu

**Solana Program ID:** `GDbrXVBiZNRPkFKPiEhSfySYFUFyuh2qsLccHnrBxsME`

## Project Overview

### Description

The project contains a time-gated piggy bank platform on Solana with a NextJS frontend. Anyone can set up their own piggy banks with an unlock timer and name, and people can freely deposit into other users' (or their own) banks. The funds can only be withdrawn from a piggy bank after the preset time period expires.
The frontend allows for interaction with the contract such as init, deposit and withdraw; and it can show piggybank metadata for a given public key. Also, it is possible to fund other users' piggy banks.

Example use cases could be

- piggy bank to save money for later
- donations that should not be available for withdrawal before some time has passed
- deferred salary payment
- ...

### Key Features

- Feature 1: Create a personal piggy bank with time limit and optional name
- Feature 2: Deposit into own or other user's piggy banks
- Feature 3: Withdraw from your own piggy bank after the timer has expired

### How to Use the dApp

1. **Connect Wallet**
2. **Main Action 1:** On the main page, set an unlock time, optional name and click "Initialize", sign the transaction
3. **Main Action 2:** You can then see the current state of the piggy bank
4. **Main Action 3:** Deposit SOL into your piggybank, or deposit SOL into the piggybank from another wallet
5. **Main Action 4:** After the timer expires, withdraw your SOL
6. **Main Action 5:** If you know someone else with a piggybank, go to "Fund Others" and paste their address and select a target to fund their piggybank

## Program Architecture

The program consists of three main instructions: _initialize_, _deposit_ and _withdraw_. All instructions use a piggybank account struct and the signer to handle the interaction:

- initialize sets up a piggybank PDA for the signers public key and name
- deposit transfers SOL into a piggybank
- withdraw tries to withdraw & close the piggybank if the owner requests it

The piggybank struct itself stores its owner, the unlock timestamp, name and PDA seed.

### PDA Usage

PDAs are used to store the unlock timestamp and name for a given piggybank. They are derived from the `b"piggybank"` base seed and the owners' public key as well as the configured name. See `programs/piggybank/src/instructions/init.rs` for an example.

The `has_one` constraint enforces that only the owner can withdraw from / close their own piggybank.

**PDAs Used:**

- PDA 1: Piggybank
  Each user can set up their personal piggybank PDAs which allows them to collect SOL and later withdraw them

### Program Instructions

**Instructions Implemented:**

- initialize: Initialize a piggybank for yourself
- deposit: Deposit into any existing piggybank, given you know the public key of the recipient
- withdraw: Withdraw & Close your own piggybank account, sending all funds within to your wallet

### Account Structure

The contract uses a single account struct for each users' PDA:

```rust
// Piggybank main struct
#[account]
#[derive(InitSpace)]
pub struct Piggybank {
    pub owner: Pubkey, // owner of the piggybank
    pub unlock_timestamp: i64, // the required timestamp for the bank to unlock
    #[max_len(32)]
    pub name: String, // name of the piggybank
    pub bump: u8, // the PDA bump
}
```

This is all that has to be stored for implementing the time-gated piggybank.

## Testing

### Test Coverage

Tests use the chai test suite in combination with `chai-as-promised`.
All instructions are tested for multiple paths and the necessary results are checked accordingly.
Since the contract implements a time-based piggybank, some tests need to wait for transactions to be finalized and/or manual timeouts, so it is to be expected that the test suite takes some time.

**Happy Path Tests:**

- Test 1: Initialize with valid fields
- Test 2: Init two piggybanks for the same owner with different name
- Test 3: Deposit lamports to the piggybank
- Test 4: Withdraw and close the piggybank
- Test 5: Close the piggybank if nothing was deposited

**Unhappy Path Tests:**

- Test 1: Initialize with invalid (past) timestamp
- Test 2: Initialize for existing piggybank fails
- Test 3: Initialize for empty name fails
- Test 4: Cannot deposit to a closed piggybank
- Test 5: Cannot withdraw from a locked piggybank
- Test 6: Cannot withdraw from another users' piggybank

### Running Tests

Make sure to install dependencies before running the tests, since they use _Chai as Promised_.

```bash
npm i
anchor test
```

### Additional Notes for Evaluators

Due to some RPC limitations, the UI might be in an invalid state after some interactions like `init`.
If this happens, please manually refresh the page, or use the refresh button.
