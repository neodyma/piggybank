use anchor_lang::prelude::*;

pub const PIGGY_NAME_MAX_LEN: u8 = 32u8;

#[account]
#[derive(InitSpace)]
pub struct Piggybank {
    pub owner: Pubkey,
    pub unlock_timestamp: i64,
    #[max_len(PIGGY_NAME_MAX_LEN)]
    pub name: String,
    pub bump: u8,
}
