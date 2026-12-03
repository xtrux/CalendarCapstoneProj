<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Adds the Content Security Policy and other security headers to every
 * response (NF1/NF2). Scripts may only come from this site and the
 * Bootstrap CDN, so injected <script> tags and onclick="" are blocked.
 */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $cdn = 'https://cdn.jsdelivr.net';     // Bootstrap CSS + JS
        $fonts = 'https://fonts.bunny.net';    // Instrument Sans

        // While `npm run dev` runs, Vite serves JS/CSS from its own server,
        // whose address is written to public/hot. Allow it only then.
        $vite = '';
        $viteSocket = '';
        if (is_file(public_path('hot'))) {
            $vite = rtrim(trim((string) file_get_contents(public_path('hot'))), '/');
            $viteSocket = preg_replace('#^http#', 'ws', $vite); // hot reload
        }

        $policy = [
            "default-src 'self'",
            "script-src 'self' $cdn $vite",
            // Inline style="" attributes and Livewire's <style> tag need this.
            "style-src 'self' 'unsafe-inline' $cdn $fonts $vite",
            "font-src 'self' $fonts data:",
            "img-src 'self' data:",               // Bootstrap's icons are data: SVGs
            "connect-src 'self' $cdn $vite $viteSocket", // $cdn: lets DevTools load Bootstrap's source maps            "form-action 'self'",
            "frame-ancestors 'none'",
            "base-uri 'self'",
            "object-src 'none'",
        ];

        $response->headers->set('Content-Security-Policy', implode('; ', array_map('trim', $policy)));
        $response->headers->set('X-Frame-Options', 'DENY');
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

        // Only over HTTPS (the droplet): tell browsers to never use plain HTTP.
        if ($request->secure()) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        return $response;
    }
}
