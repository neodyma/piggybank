use anchor_lang::prelude::*;

#[error_code]
pub enum PiggybankError {
    #[msg("Piggybank is locked!")]
    Locked,
    #[msg("Invalid unlock time!")]
    InvalidTimestamp,
    #[msg("Invalid name (max 32 chars)!")]
    InvalidName,
}
