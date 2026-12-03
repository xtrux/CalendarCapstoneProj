<x-layout title="Settings" hide-footer="true">
    <div class="d-flex flex-column justify-content-center align-items-center bg-primary bg-gradient  p-4"
        style="min-height: 100vh;">
        <h2 class="fw-bold text-center text-body-emphasis mb-4">Welcome {{auth()->user()->username}}</h2>

        @if ($user->profile_picture ?? auth()->user()->profile_picture)
            <img src="{{ asset('storage/' . auth()->user()->profile_picture) }}" alt="Profile picture"
                class="rounded-circle mb-4" style="width: 100px; height: 100px; object-fit: cover;">
        @else
            <div class="rounded-circle bg-secondary d-flex align-items-center justify-content-center mb-4"
                style="width: 100px; height: 100px; color: white; font-size: 2rem;">
                {{ auth()->user()->initials() }}
            </div>
        @endif

        <div class="card shadow rounded-4 border-0" style="max-width: 400px; width: 100%;">
            <div class="card-body p-4">

                @if (session('success'))
                    <div class="alert alert-success small">
                        {{ session('success') }}
                    </div>
                @endif


                <form action="/changeProfilePicture" method="POST" enctype="multipart/form-data">
                    @csrf
                    <div class="mb-3">
                        <label for="profile_picture" class="form-label">Change Profile Picture</label>
                        <div class="d-flex gap-2">
                            <input type="file" class="form-control bg-body-tertiary border-0" id="profile_picture"
                                name="profile_picture" accept="image/png, image/jpeg, image/webp" required>
                            <button type="submit" class="btn btn-dark rounded-pill py-2">Update</button>
                        </div>
                        @error('profile_picture')
                            <div class="text-danger small mt-1">{{ $message }}</div>
                        @enderror
                        <hr>
                    </div>
                </form>


                <form action="/changeUsername" method="POST">
                    @csrf
                    <div class="mb-3">
                        <label for="username" class="form-label">Change Username</label>
                        <div class="d-flex gap-2">
                            <input type="text"
                                class="form-control bg-body-tertiary border-0 @error('username') is-invalid @enderror"
                                id="username" name="username" placeholder="your new username" required>
                            <button type="submit" class="btn btn-dark  rounded-pill py-2">Update</button>
                        </div>
                        @error('username')
                            <div class="text-danger small mt-1">{{ $message }}</div>
                        @enderror
                        <hr>
                    </div>
                </form>
                <form action="/changeEmail" method="POST">
                    @csrf
                    <div class="mb-3 ">
                        <label for="email" class="form-label">Change Email</label>
                        <div class="d-flex gap-2">
                            <input type="email"
                                class="form-control bg-body-tertiary border-0 @error('email') is-invalid @enderror"
                                id="email" name="email" placeholder="your new email" required>
                            <button type="submit" class="btn btn-dark  rounded-pill py-2">Update</button>
                        </div>
                        @error('email')
                            <div class="text-danger small mt-1">{{ $message }}</div>
                        @enderror
                        <hr>
                    </div>
                </form>
                <form action="/changePassword" method="POST">
                    @csrf
                    <div class="mb-3 gap-3">
                        <label for="oldPass" class="form-label">Change Password</label>
                        <div class="mb-3">
                            <input type="password" class="form-control bg-body-tertiary border-0" id="oldPass"
                                name="oldPass" placeholder="old password" required>
                            @error('oldPass')
                                <div class="text-danger small mt-1">{{ $message }}</div>
                            @enderror
                        </div>
                        <div class="mb-3">

                            <input type="password" class="form-control bg-body-tertiary border-0" id="newPass"
                                name="newPass" placeholder="new password" required>
                            @error('newPass')
                                <div class="text-danger small mt-1">{{ $message }}</div>
                            @enderror
                        </div>
                        <div class="mb-3">

                            <input type="password" class="form-control bg-body-tertiary border-0"
                                id="newPass_confirmation" name="newPass_confirmation" placeholder="confirm new password"
                                required>
                        </div>
                        <button type="submit" class="btn btn-dark w-100  rounded-pill py-2">Update</button>

                        <hr>
                    </div>
                </form>
                <form action="/deleteUser" method="POST" data-confirm="Delete your account? This cannot be undone."
                    data-confirm-button="Delete account">
                    @csrf
                    <div class="mb-3 gap-3">
                        <label for="password" class="form-label">Delete Account Password</label>
                        <div class="mb-3">
                            <input type="password" class="form-control bg-body-tertiary border-0" id="password"
                                name="password" placeholder="old password" required>
                            @error('password')
                                <div class="text-danger small mt-1">{{ $message }}</div>
                            @enderror
                        </div>
                        <button type="submit" class="btn btn-danger w-100  rounded-pill py-2">Delete</button>

                        <hr>
                    </div>
                </form>




            </div>
        </div>
    </div>
</x-layout>