use anchor_lang::prelude::*;

use crate::{state::Piggybank, PiggybankError};

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(
        init,
        payer = owner,
        space = 8 + Piggybank::INIT_SPACE,
        seeds = [b"piggybank", owner.key().as_ref()],
        bump
    )]
    pub piggybank: Account<'info, Piggybank>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub system_program: Program<'info, System>,
}

impl<'info> Initialize<'info> {
    pub fn initialize(&mut self, bump: u8, unlock_timestamp: i64) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(unlock_timestamp > now, PiggybankError::InvalidTimestamp);

        let piggy = &mut self.piggybank;

        piggy.owner = self.owner.key();
        piggy.unlock_timestamp = unlock_timestamp;
        piggy.bump = bump;

        Ok(())
    }
}
