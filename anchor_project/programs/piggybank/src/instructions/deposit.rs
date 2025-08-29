#![allow(deprecated)]
use anchor_lang::{
    prelude::*,
    solana_program::{program::invoke, system_instruction},
};

use crate::state::Piggybank;

#[derive(Accounts)]
pub struct Deposit<'info> {
    #[account(
        mut,
        seeds = [b"piggybank", piggybank.owner.as_ref(), piggybank.name.as_bytes()],
        bump = piggybank.bump
    )]
    pub piggybank: Account<'info, Piggybank>,

    #[account(mut)]
    pub payer: Signer<'info>,

    pub system_program: Program<'info, System>,
}

impl<'info> Deposit<'info> {
    pub fn deposit(&mut self, amount: u64) -> Result<()> {
        let ix = system_instruction::transfer(&self.payer.key(), &self.piggybank.key(), amount);

        invoke(
            &ix,
            &[
                self.payer.to_account_info(),
                self.piggybank.to_account_info(),
                self.system_program.to_account_info(),
            ],
        )?;

        Ok(())
    }
}
