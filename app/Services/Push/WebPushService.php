<?php

namespace App\Services\Push;

use App\Models\PushSubscription;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Standards-compliant RFC 8291 (aes128gcm) + RFC 8292 (VAPID ES256) Web Push sender
 * implemented with native PHP 8.2 OpenSSL (zero external binary dependencies).
 */
class WebPushService
{
    public function isConfigured(): bool
    {
        return trim((string) config('services.webpush.public_key', '')) !== ''
            && trim((string) config('services.webpush.private_key', '')) !== '';
    }

    /**
     * Send a Web Push payload to a single PushSubscription.
     * Automatically deletes expired subscriptions when the push service returns 404 or 410 Gone.
     *
     * @param  array<string, mixed>  $payload
     * @return array{success:bool, status:string, http_status:?int, expired:bool, error:?string}
     */
    public function send(PushSubscription $subscription, array $payload): array
    {
        if (!$this->isConfigured()) {
            Log::info('[WEBPUSH:UNCONFIGURED] Push skipped because VAPID keys are not set', [
                'subscription_id' => $subscription->id,
                'user_id'         => $subscription->user_id,
                'payload'         => $payload,
            ]);

            return [
                'success'     => false,
                'status'      => 'logged',
                'http_status' => null,
                'expired'     => false,
                'error'       => 'Clés VAPID non configurées (exécutez php artisan webpush:vapid).',
            ];
        }

        try {
            $jsonPayload = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
            $encryptedBody = $this->encryptAes128Gcm($subscription, $jsonPayload);
            $vapidHeader = $this->buildVapidAuthorizationHeader($subscription->endpoint);

            $response = Http::timeout((int) config('services.webpush.timeout', 8))
                ->withHeaders([
                    'Authorization'    => $vapidHeader,
                    'TTL'              => (string) config('services.webpush.ttl', 86400),
                    'Urgency'          => 'high',
                    'Content-Encoding' => 'aes128gcm',
                ])
                ->withBody($encryptedBody, 'application/octet-stream')
                ->post($subscription->endpoint);

            $code = $response->status();

            if ($response->successful()) {
                $subscription->forceFill(['last_used_at' => now()])->save();

                return [
                    'success'     => true,
                    'status'      => 'sent',
                    'http_status' => $code,
                    'expired'     => false,
                    'error'       => null,
                ];
            }

            // Automatic cleanup of expired / unsubscribed endpoints (RFC 8030)
            if (in_array($code, [404, 410], true)) {
                $endpointPreview = mb_substr($subscription->endpoint, 0, 80);
                $subscription->delete();

                Log::info('[WEBPUSH:EXPIRED_CLEANUP] Deleted expired push subscription', [
                    'user_id'     => $subscription->user_id,
                    'http_status' => $code,
                    'endpoint'    => $endpointPreview,
                ]);

                return [
                    'success'     => false,
                    'status'      => 'failed',
                    'http_status' => $code,
                    'expired'     => true,
                    'error'       => "Abonnement Push expiré (HTTP {$code}) — supprimé automatiquement.",
                ];
            }

            return [
                'success'     => false,
                'status'      => 'failed',
                'http_status' => $code,
                'expired'     => false,
                'error'       => "Échec Push HTTP {$code} : " . mb_substr($response->body(), 0, 200),
            ];
        } catch (\Throwable $e) {
            return [
                'success'     => false,
                'status'      => 'failed',
                'http_status' => null,
                'expired'     => false,
                'error'       => $e->getMessage(),
            ];
        }
    }

    /**
     * RFC 8292 VAPID Authorization header (`vapid t=<JWT>, k=<publicKey>`).
     */
    private function buildVapidAuthorizationHeader(string $endpoint): string
    {
        $parts = parse_url($endpoint);
        if (!$parts || empty($parts['scheme']) || empty($parts['host'])) {
            throw new RuntimeException('Endpoint Web Push invalide.');
        }

        $aud = $parts['scheme'] . '://' . $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : '');
        $subject = (string) config('services.webpush.subject', 'mailto:no-reply@takwa.com');
        $pubB64 = trim((string) config('services.webpush.public_key'));
        $privB64 = trim((string) config('services.webpush.private_key'));

        $header = VapidKeyGenerator::base64UrlEncode(json_encode(['typ' => 'JWT', 'alg' => 'ES256'], JSON_THROW_ON_ERROR));
        $claims = VapidKeyGenerator::base64UrlEncode(json_encode([
            'aud' => $aud,
            'exp' => time() + 43200, // 12h
            'sub' => $subject,
        ], JSON_THROW_ON_ERROR));

        $signingInput = $header . '.' . $claims;

        $pem = VapidKeyGenerator::rawKeysToPrivatePem(
            VapidKeyGenerator::base64UrlDecode($privB64),
            VapidKeyGenerator::base64UrlDecode($pubB64)
        );

        $privKey = openssl_pkey_get_private($pem);
        if ($privKey === false) {
            throw new RuntimeException('Impossible de charger la clé privée VAPID.');
        }

        $derSignature = '';
        if (!openssl_sign($signingInput, $derSignature, $privKey, OPENSSL_ALGO_SHA256)) {
            throw new RuntimeException('Échec de signature ES256 VAPID.');
        }

        $rawSignature = $this->derToRawEcdsaSignature($derSignature, 32);
        $jwt = $signingInput . '.' . VapidKeyGenerator::base64UrlEncode($rawSignature);

        return "vapid t={$jwt}, k={$pubB64}";
    }

    /**
     * RFC 8291 (`aes128gcm`) payload encryption using ephemeral ECDH P-256 + HKDF-SHA256 + AES-128-GCM.
     */
    private function encryptAes128Gcm(PushSubscription $subscription, string $plaintext): string
    {
        $uaPublic = VapidKeyGenerator::base64UrlDecode($subscription->public_key);
        $authSecret = VapidKeyGenerator::base64UrlDecode($subscription->auth_token);

        if (strlen($uaPublic) !== 65 || $uaPublic[0] !== "\x04") {
            throw new RuntimeException('Clé publique p256dh de l\'abonnement Push invalide.');
        }

        // Ephemeral server key pair (cross-platform Linux & Windows)
        $asKey = VapidKeyGenerator::createEcKeyPair();
        $asDetails = openssl_pkey_get_details($asKey);
        $asPublic = "\x04"
            . str_pad($asDetails['ec']['x'], 32, "\x00", STR_PAD_LEFT)
            . str_pad($asDetails['ec']['y'], 32, "\x00", STR_PAD_LEFT);

        $uaPubKey = openssl_pkey_get_public(VapidKeyGenerator::rawPublicToPem($uaPublic));
        if ($uaPubKey === false) {
            throw new RuntimeException('Impossible de charger la clé publique du navigateur.');
        }

        $ecdhSecret = openssl_pkey_derive($uaPubKey, $asKey, 32);
        if ($ecdhSecret === false) {
            throw new RuntimeException('Échec de dérivation ECDH P-256.');
        }

        $salt = random_bytes(16);

        // RFC 8291 Section 3.3: IKM = HKDF(salt=auth_secret, ikm=ecdh_secret, info="WebPush: info\0" || ua_public || as_public, len=32)
        $keyInfo = "WebPush: info\x00" . $uaPublic . $asPublic;
        $ikm = hash_hkdf('sha256', $ecdhSecret, 32, $keyInfo, $authSecret);

        // RFC 8188 CEK & Nonce
        $cek = hash_hkdf('sha256', $ikm, 16, "Content-Encoding: aes128gcm\x00", $salt);
        $nonce = hash_hkdf('sha256', $ikm, 12, "Content-Encoding: nonce\x00", $salt);

        // Plaintext + final record delimiter 0x02
        $padded = $plaintext . "\x02";
        $tag = '';
        $ciphertext = openssl_encrypt($padded, 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $tag, '', 16);
        if ($ciphertext === false) {
            throw new RuntimeException('Échec du chiffrement AES-128-GCM Web Push.');
        }

        // RFC 8188 header: salt(16) || rs(4, big-endian uint32=4096) || idlen(1=65) || keyid(65)
        $header = $salt . pack('N', 4096) . chr(strlen($asPublic)) . $asPublic;

        return $header . $ciphertext . $tag;
    }

    /**
     * Convert ASN.1 DER ECDSA signature into fixed-length raw R||S (64 bytes for P-256).
     */
    private function derToRawEcdsaSignature(string $der, int $partLength = 32): string
    {
        $pos = 0;
        if (ord($der[$pos++]) !== 0x30) {
            throw new RuntimeException('Signature DER ECDSA invalide.');
        }
        $seqLen = ord($der[$pos++]);
        if ($seqLen & 0x80) {
            $pos += ($seqLen & 0x7F);
        }

        $readInt = function () use ($der, &$pos, $partLength): string {
            if (ord($der[$pos++]) !== 0x02) {
                throw new RuntimeException('Composant entier DER ECDSA invalide.');
            }
            $len = ord($der[$pos++]);
            $val = substr($der, $pos, $len);
            $pos += $len;
            $val = ltrim($val, "\x00");
            return str_pad($val, $partLength, "\x00", STR_PAD_LEFT);
        };

        return $readInt() . $readInt();
    }
}
