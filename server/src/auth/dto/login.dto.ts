/**
 * Login request DTO.
 * Never logs the password; the service hashes and compares against the stored
 * Argon2id hash. Generic failure messages prevent account enumeration.
 */
import { IsString, IsNotEmpty, MinLength } from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  username!: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  password!: string;
}
