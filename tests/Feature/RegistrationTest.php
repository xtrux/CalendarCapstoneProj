<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    // i used claude to write this first test case to see how they work
    public function test_registration_fails_with_duplicate_username()
    {
        User::factory()->create(['username' => 'xtrux']);
        $response = $this->post('/register', [
            'username' => 'xtrux',
            'email' => 'test@test.com',
            'password' => 'Password123',
            'password_confirmation' => 'Password123', ]);
        $response->assertSessionHasErrors('username');
    }

    public function test_registration_fails_with_duplicate_email()
    {
        User::factory()->create(['email' => 'test@test.com']);
        $response = $this->post('/register', [
            'username' => 'xtrux',
            'email' => 'test@test.com',
            'password' => 'Password123',
            'password_confirmation' => 'Password123', ]);
        $response->assertSessionHasErrors('email');
    }

    public function test_email_is_proper_format()
    {
        $response = $this->post('/register', [
            'username' => 'xtrux',
            'email' => 'test',
            'password' => 'Password123',
            'password_confirmation' => 'Password123', ]);
        $response->assertSessionHasErrors('email');
    }

    public function test_pw_length()
    {
        $response = $this->post('/register', [
            'username' => 'xtrux',
            'email' => 'test@test.com',
            'password' => 'Pw1',
            'password_confirmation' => 'Password123', ]);
        $response->assertSessionHasErrors('password');
    }

    public function test_pw_uppercase()
    {
        $response = $this->post('/register', [
            'username' => 'xtrux',
            'email' => 'test@test.com',
            'password' => 'password123',
            'password_confirmation' => 'Password123', ]);
        $response->assertSessionHasErrors('password');
    }

    public function test_password_requirements()
    {
        $response = $this->post('/register', [
            'username' => 'xtrux',
            'email' => 'test@test.com',
            'password' => 'Password123',
            'password_confirmation' => 'Password123', ]);
        $response->assertSessionHasNoErrors();
    }

    public function test_password_is_hashed()
    {
        $response = $this->post('/register', [
            'username' => 'xtrux',
            'email' => 'test@test.com',
            'password' => 'Password123',
            'password_confirmation' => 'Password123', ]);
        $user = User::where('username', 'xtrux')->first();
        $this->assertNotEquals('Password123', $user->password);
        $this->assertTrue(Hash::check('Password123', $user->password));
    }

    // "Login / Registration case 1": blank fields say which field is missing.
    public function test_blank_registration_fields_are_rejected()
    {
        $response = $this->post('/register', [
            'username' => '',
            'email' => '',
            'password' => '',
            'password_confirmation' => '',
        ]);

        $response->assertSessionHasErrors(['username', 'email', 'password']);
        $this->assertSame(0, User::count());
    }

    // Unit test cases 5 and 6: the stored hash only matches the real password.
    public function test_password_verify_rejects_wrong_password_and_accepts_right_one()
    {
        $this->post('/register', [
            'username' => 'xtrux',
            'email' => 'test@test.com',
            'password' => 'Password123',
            'password_confirmation' => 'Password123', ]);
        $user = User::where('username', 'xtrux')->first();

        $this->assertFalse(Hash::check('Wrongpass1', $user->password));
        $this->assertTrue(Hash::check('Password123', $user->password));
    }

    // Change email case 2 / unit test case 11: "test2@test" has no domain ending.
    public function test_email_without_a_domain_ending_is_rejected()
    {
        $response = $this->post('/register', [
            'username' => 'xtrux',
            'email' => 'test2@test',
            'password' => 'Password123',
            'password_confirmation' => 'Password123', ]);

        $response->assertSessionHasErrors('email');
        $this->assertSame(0, User::count());
    }
}
