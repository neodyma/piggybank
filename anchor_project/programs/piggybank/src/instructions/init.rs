use anchor_lang::prelude::*;

use crate::{
    state::{Piggybank, PIGGY_NAME_MAX_LEN},
    PiggybankError,
};

#[derive(Accounts)]
#[instruction(unlock_timestamp: i64, name: String)]
pub struct Initialize<'info> {
    #[account(
        init,
        payer = owner,
        space = 8 + Piggybank::INIT_SPACE,
        seeds = [b"piggybank", owner.key().as_ref(), name.as_bytes()],
        bump
    )]
    pub piggybank: Account<'info, Piggybank>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub system_program: Program<'info, System>,
}

impl<'info> Initialize<'info> {
    pub fn initialize(&mut self, bump: u8, unlock_timestamp: i64, name: String) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(unlock_timestamp > now, PiggybankError::InvalidTimestamp);

        let name_bytes = name.as_bytes();
        require!(!name_bytes.is_empty(), PiggybankError::InvalidName);
        require!(
            name_bytes.len() <= PIGGY_NAME_MAX_LEN.into(),
            PiggybankError::InvalidName
        );
        require!(
            !name_bytes.iter().any(|c| *c == 0),
            PiggybankError::InvalidName
        );

        let piggy = &mut self.piggybank;

        piggy.owner = self.owner.key();
        piggy.unlock_timestamp = unlock_timestamp;
        piggy.name = name;
        piggy.bump = bump;

        Ok(())
    }
}
