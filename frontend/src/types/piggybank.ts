/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/piggybank.json`.
 */
export type Piggybank = {
  "address": "GDbrXVBiZNRPkFKPiEhSfySYFUFyuh2qsLccHnrBxsME",
  "metadata": {
    "name": "piggybank",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Created with Anchor"
  },
  "instructions": [
    {
      "name": "deposit",
      "discriminator": [
        242,
        35,
        198,
        137,
        82,
        225,
        242,
        182
      ],
      "accounts": [
        {
          "name": "piggybank",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  105,
                  103,
                  103,
                  121,
                  98,
                  97,
                  110,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "piggybank.owner",
                "account": "piggybank"
              },
              {
                "kind": "account",
                "path": "piggybank.name",
                "account": "piggybank"
              }
            ]
          }
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "initialize",
      "discriminator": [
        175,
        175,
        109,
        31,
        13,
        152,
        155,
        237
      ],
      "accounts": [
        {
          "name": "piggybank",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  105,
                  103,
                  103,
                  121,
                  98,
                  97,
                  110,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "arg",
                "path": "name"
              }
            ]
          }
        },
        {
          "name": "owner",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "unlockTimestamp",
          "type": "i64"
        },
        {
          "name": "name",
          "type": "string"
        }
      ]
    },
    {
      "name": "withdraw",
      "discriminator": [
        183,
        18,
        70,
        156,
        148,
        109,
        161,
        34
      ],
      "accounts": [
        {
          "name": "piggybank",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  105,
                  103,
                  103,
                  121,
                  98,
                  97,
                  110,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "piggybank.owner",
                "account": "piggybank"
              },
              {
                "kind": "account",
                "path": "piggybank.name",
                "account": "piggybank"
              }
            ]
          }
        },
        {
          "name": "owner",
          "writable": true,
          "signer": true,
          "relations": [
            "piggybank"
          ]
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    }
  ],
  "accounts": [
    {
      "name": "piggybank",
      "discriminator": [
        214,
        117,
        165,
        69,
        188,
        240,
        156,
        245
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "locked",
      "msg": "Piggybank is locked!"
    },
    {
      "code": 6001,
      "name": "invalidTimestamp",
      "msg": "Invalid unlock time!"
    },
    {
      "code": 6002,
      "name": "invalidName",
      "msg": "Invalid name (max 32 chars)!"
    }
  ],
  "types": [
    {
      "name": "piggybank",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "unlockTimestamp",
            "type": "i64"
          },
          {
            "name": "name",
            "type": "string"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    }
  ]
};
