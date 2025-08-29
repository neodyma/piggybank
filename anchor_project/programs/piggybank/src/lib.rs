#![allow(unexpected_cfgs, deprecated)]
use anchor_lang::prelude::*;

declare_id!("GDbrXVBiZNRPkFKPiEhSfySYFUFyuh2qsLccHnrBxsME");

pub mod error;
pub mod instructions;
pub mod state;

pub use error::*;
pub use instructions::*;

#[program]
pub mod piggybank {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>, unlock_timestamp: i64, name: String) -> Result<()> {
        msg!(
            "Initializing Piggybank for {:?} with unlock UNIX timestamp {:?}",
            ctx.accounts.owner,
            unlock_timestamp
        );

        ctx.accounts
            .initialize(ctx.bumps.piggybank, unlock_timestamp, name)
    }

    pub fn deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
        ctx.accounts.deposit(amount)
    }

    pub fn withdraw(ctx: Context<Withdraw>) -> Result<()> {
        ctx.accounts.withdraw()
    }
}
