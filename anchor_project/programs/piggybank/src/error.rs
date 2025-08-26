use anchor_lang::prelude::*;

#[error_code]
pub enum PiggybankError {
    #[msg("Piggybank is locked!")]
    Locked,
    #[msg("Invalid unlock time!")]
    InvalidTimestamp,
}
