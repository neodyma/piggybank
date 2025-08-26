use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct Piggybank {
    pub owner: Pubkey,
    pub unlock_timestamp: i64,
    pub bump: u8,
}
