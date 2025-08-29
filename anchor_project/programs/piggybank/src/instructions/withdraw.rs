use anchor_lang::prelude::*;

use crate::{state::Piggybank, PiggybankError};

#[derive(Accounts)]
pub struct Withdraw<'info> {
    #[account(
        mut,
        has_one = owner,
        seeds = [b"piggybank", piggybank.owner.as_ref(), piggybank.name.as_bytes()],
        bump = piggybank.bump,
        close = owner
    )]
    pub piggybank: Account<'info, Piggybank>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub system_program: Program<'info, System>,
}

impl<'info> Withdraw<'info> {
    pub fn withdraw(&mut self) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(
            now >= self.piggybank.unlock_timestamp,
            PiggybankError::Locked
        );

        Ok(())
    }
}
