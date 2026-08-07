/*
|--------------------------------------------------------------------------
| Add Reference Support to OTP Codes
|--------------------------------------------------------------------------
|
| Ride-start OTP ko specific booking ke saath bind karne ke liye:
|
| reference_type = 'booking'
| reference_id   = booking ID
|
| Existing register/login/forgot-password OTPs ke liye dono fields NULL
| reh sakti hain.
|
*/

ALTER TABLE otp_codes
  ADD COLUMN reference_type VARCHAR(50) NULL
    AFTER purpose,

  ADD COLUMN reference_id BIGINT UNSIGNED NULL
    AFTER reference_type;

/*
|--------------------------------------------------------------------------
| OTP Lookup Index
|--------------------------------------------------------------------------
|
| Mobile, purpose aur booking reference ke through latest active OTP
| efficiently find karne ke liye.
|
*/

CREATE INDEX idx_otp_codes_mobile_purpose_reference
  ON otp_codes (
    mobile,
    purpose,
    reference_type,
    reference_id,
    created_at
  );

/*
|--------------------------------------------------------------------------
| Active OTP Cleanup Index
|--------------------------------------------------------------------------
*/

CREATE INDEX idx_otp_codes_active_expiry
  ON otp_codes (
    verified_at,
    expires_at
  );