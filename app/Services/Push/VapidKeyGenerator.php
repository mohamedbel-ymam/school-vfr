<?php

namespace App\Services\Push;

use RuntimeException;

class VapidKeyGenerator
{
    /**
     * Cross-platform (Linux/Docker & Windows) P-256 EC keypair creation via OpenSSL.
     *
     * @return \OpenSSLAsymmetricKey
     */
    public static function createEcKeyPair()
    {
        $options = [
            'curve_name'       => 'prime256v1',
            'private_key_type' => OPENSSL_KEYTYPE_EC,
        ];

        $key = @openssl_pkey_new($options);
        if ($key !== false) {
            return $key;
        }

        // Windows fallback when OPENSSL_CONF is not configured in environment
        $tmpConfig = tempnam(sys_get_temp_dir(), 'takwa_openssl_');
        if ($tmpConfig === false) {
            throw new RuntimeException('Impossible de créer la configuration temporaire OpenSSL.');
        }

        try {
            file_put_contents($tmpConfig, "[req]\ndefault_bits = 2048\ndistinguished_name = dn\n[dn]\n");
            $key = openssl_pkey_new(array_merge($options, [
                'private_key_bits' => 2048,
                'config'           => $tmpConfig,
            ]));
        } finally {
            @unlink($tmpConfig);
        }

        if ($key === false) {
            throw new RuntimeException('Impossible de générer la paire de clés VAPID EC P-256 via OpenSSL.');
        }

        return $key;
    }

    /**
     * Generate a P-256 (prime256v1) VAPID key pair encoded in Base64URL
     * (65-byte uncompressed public key 0x04||X||Y, 32-byte raw private key D).
     *
     * @return array{publicKey: string, privateKey: string}
     */
    public static function generate(): array
    {
        $key = self::createEcKeyPair();

        $details = openssl_pkey_get_details($key);
        if (!is_array($details) || empty($details['ec']['x']) || empty($details['ec']['y']) || empty($details['ec']['d'])) {
            throw new RuntimeException('Détails EC P-256 incomplets lors de la génération VAPID.');
        }

        $x = str_pad($details['ec']['x'], 32, "\x00", STR_PAD_LEFT);
        $y = str_pad($details['ec']['y'], 32, "\x00", STR_PAD_LEFT);
        $d = str_pad($details['ec']['d'], 32, "\x00", STR_PAD_LEFT);

        $uncompressedPublic = "\x04" . $x . $y;

        return [
            'publicKey'  => self::base64UrlEncode($uncompressedPublic),
            'privateKey' => self::base64UrlEncode($d),
        ];
    }

    /**
     * Build a standard SEC1/RFC 5915 EC PRIVATE KEY PEM from raw 32-byte private key + 65-byte public key.
     */
    public static function rawKeysToPrivatePem(string $rawPrivate32, string $rawPublic65): string
    {
        $d = str_pad($rawPrivate32, 32, "\x00", STR_PAD_LEFT);
        if (strlen($rawPublic65) !== 65 || $rawPublic65[0] !== "\x04") {
            throw new RuntimeException('Clé publique VAPID P-256 invalide (65 octets non compressés attendus).');
        }

        // ASN.1 DER ECPrivateKey for prime256v1 (OID 1.2.840.10045.3.1.7)
        $der = "\x30\x77"
            . "\x02\x01\x01"
            . "\x04\x20" . $d
            . "\xa0\x0a\x06\x08\x2a\x86\x48\xce\x3d\x03\x01\x07"
            . "\xa1\x44\x03\x42\x00" . $rawPublic65;

        return "-----BEGIN EC PRIVATE KEY-----\n"
            . chunk_split(base64_encode($der), 64, "\n")
            . "-----END EC PRIVATE KEY-----\n";
    }

    /**
     * Build a SubjectPublicKeyInfo PEM from a 65-byte uncompressed P-256 public key.
     */
    public static function rawPublicToPem(string $rawPublic65): string
    {
        if (strlen($rawPublic65) !== 65 || $rawPublic65[0] !== "\x04") {
            throw new RuntimeException('Clé publique EC P-256 invalide (65 octets attendus).');
        }

        // Fixed SPKI header for P-256 uncompressed public key
        $spkiHeader = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200');
        $der = $spkiHeader . $rawPublic65;

        return "-----BEGIN PUBLIC KEY-----\n"
            . chunk_split(base64_encode($der), 64, "\n")
            . "-----END PUBLIC KEY-----\n";
    }

    public static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    public static function base64UrlDecode(string $data): string
    {
        $padded = strtr($data, '-_', '+/');
        $rem = strlen($padded) % 4;
        if ($rem > 0) {
            $padded .= str_repeat('=', 4 - $rem);
        }
        $decoded = base64_decode($padded, true);
        if ($decoded === false) {
            throw new RuntimeException('Chaîne Base64URL invalide.');
        }
        return $decoded;
    }
}
