<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_account_lockout_five_attempts()
    {
        $user = User::factory()->create(['email' => 'test@test.com', 'password' => 'Password123']);

        for ($i = 0; $i < 5; $i++) {
            $response = $this->post('/login', [
                'email' => 'test@test.com',
                'password' => 'Password1']);
        }
        $response = $this->post('/login', [
            'email' => 'test@test.com',
            'password' => 'Password123']);
        $user->refresh();
        $this->assertTrue($user->failed_login_attempts == 5);
        $this->assertNotNull($user->locked_until);
        $response->assertSessionHasErrors('locked_until');
    }

    public function test_correct_password()
    {
        $user = User::factory()->create(['email' => 'test@test.com', 'password' => 'Password123']);
        $response = $this->post('/login', [
            'email' => 'test@test.com',
            'password' => 'Password123']);
        $response->assertSessionHasNoErrors('password');
    }

    public function test_wrong_password()
    {
        $user = User::factory()->create(['email' => 'test@test.com', 'password' => 'Password123']);
        $response = $this->post('/login', [
            'email' => 'test@test.com',
            'password' => 'Password12']);
        $response->assertSessionHasErrors('email');
    }

    // Unit test case 12: each wrong password adds one to the counter.
    public function test_failed_login_counter_increments()
    {
        $user = User::factory()->create(['email' => 'test@test.com', 'password' => 'Password123']);

        for ($i = 0; $i < 3; $i++) {
            $this->post('/login', ['email' => 'test@test.com', 'password' => 'WrongPassword1']);
        }

        $user->refresh();
        $this->assertSame(3, (int) $user->failed_login_attempts);
        $this->assertNull($user->locked_until, 'Three failures should not lock the account yet');
    }

    public function test_successful_login_resets_the_failed_login_counter()
    {
        $user = User::factory()->create(['email' => 'test@test.com', 'password' => 'Password123']);

        $this->post('/login', ['email' => 'test@test.com', 'password' => 'WrongPassword1']);
        $this->post('/login', ['email' => 'test@test.com', 'password' => 'WrongPassword1']);
        $this->post('/login', ['email' => 'test@test.com', 'password' => 'Password123']);

        $this->assertSame(0, (int) $user->fresh()->failed_login_attempts);
    }

    // "Login / Registration case 1": blank fields say which field is missing.
    public function test_blank_login_fields_are_rejected()
    {
        $response = $this->post('/login', ['email' => '', 'password' => '']);

        $response->assertSessionHasErrors(['email', 'password']);
        $this->assertGuest();
    }

    // Unknown email and wrong password must look identical (no user enumeration).
    public function test_unknown_email_and_wrong_password_give_the_same_error()
    {
        User::factory()->create(['email' => 'test@test.com', 'password' => 'Password123']);

        $wrongPassword = $this->post('/login', ['email' => 'test@test.com', 'password' => 'WrongPassword1']);
        $wrongPassword->assertSessionHasErrors(['email' => 'invalid email or password']);

        $this->flushSession();

        $unknownEmail = $this->post('/login', ['email' => 'nobody@test.com', 'password' => 'WrongPassword1']);
        $unknownEmail->assertSessionHasErrors(['email' => 'invalid email or password']);
    }
}
