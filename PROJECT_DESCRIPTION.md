# Project Description

**Deployed Frontend URL:** [TODO: Link to your deployed frontend]

**Solana Program ID:** `GDbrXVBiZNRPkFKPiEhSfySYFUFyuh2qsLccHnrBxsME`

## Project Overview

### Description

[TODO: Provide a comprehensive description of your dApp. Explain what it does. Be detailed about the core functionality.]
The project contains a time-gated piggy bank platform on Solana with a NextJS frontend. Anyone can set up their own piggy bank with an unlock timer, and people can freely deposit into other users' (or their own) banks. The funds can only be withdrawn from a piggy bank after the preset time period expires.

Example use cases could be

- piggy bank to save money for later
- donations that should not be available for withdrawal before some time has passed
- deferred salary payment
- ...

### Key Features

- Feature 1: Create a personal piggy bank with time limit
- Feature 2: Deposit into own or other user's piggy banks
- Feature 3: Withdraw from your own piggy bank after the timer has expired

### How to Use the dApp

1. **Connect Wallet**
2. **Main Action 1:** On the main page, set an unlock time and click "Initialize", sign the transaction
3. **Main Action 2:** You can then see the current state of the piggy bank
4. **Main Action 3:** Deposit SOL into your piggybank
5. **Main Action 4:** After the timer expires, withdraw your SOL
6. **Main Action 5:** If you know someone else with a piggybank, go to "Fund Others" and paste their address to fund their piggybank

## Program Architecture

[TODO: Describe your Solana program's architecture. Explain the main instructions, account structures, and data flow.]

The program consists of three main instructions: _initialize_, _deposit_ and _withdraw_. All instructions use a piggybank account struct and the signer to handle the interaction:

- initialize sets up a piggybank PDA for the signers public key
- deposit transfers SOL into a piggybank related to a given public key
- withdraw tries to withdraw & close the piggybank if the owner requests it

The piggybank struct itself stores its owner, the unlock timestamp and the PDA seed.

### PDA Usage

PDAs are used to store the unlock timestamp for a given piggybank. They are derived from the `b"piggybank"` base seed and the owners' public key. Since there is only one piggybank per user at this moment, this is enough to map every user to their personal piggybank. See `programs/piggybank/src/instructions/init.rs` for an example.

The `has_one` constraint enforces that only the owner can withdraw from / close their own piggybank.

**PDAs Used:**

- PDA 1: Piggybank
  Each user can set up their personal piggybank PDA which allows them to collect SOL and later withdraw them

### Program Instructions

**Instructions Implemented:**

- initialize: Initialize a piggybank for yourself
- deposit: Deposit into any existing piggybank, given you know the public key of the recipient
- withdraw: Withdraw & Close your own piggybank account, sending all funds within to your wallet

### Account Structure

[TODO: Describe your main account structures and their purposes]

```rust
// Example account structure (replace with your actual structs)
#[account]
pub struct YourAccountName {
    // Describe each field
}
```

## Testing

### Test Coverage

[TODO: Describe your testing approach and what scenarios you covered]

**Happy Path Tests:**

- Test 1: [Description]
- Test 2: [Description]
- ...

**Unhappy Path Tests:**

- Test 1: [Description of error scenario]
- Test 2: [Description of error scenario]
- ...

### Running Tests

```bash
# Commands to run your tests
anchor test
```

### Additional Notes for Evaluators

[TODO: Add any specific notes or context that would help evaluators understand your project better]
