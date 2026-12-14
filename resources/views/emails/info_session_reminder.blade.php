<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Rappel Séance d'Informatique</title>
</head>
<body style="margin:0;padding:24px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
        <tr>
            <td style="background:#1e1b4b;padding:24px 28px;color:#ffffff;">
                <div style="font-size:12px;text-transform:uppercase;letter-spacing:1.2px;color:#a5b4fc;font-weight:700;">
                    Établissement Takwa — Informatique
                </div>
                <h1 style="margin:8px 0 0;font-size:20px;line-height:1.3;font-weight:800;">
                    Rappel de Séance d'Informatique
                </h1>
            </td>
        </tr>
        <tr>
            <td style="padding:28px;">
                <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">
                    Bonjour <strong>{{ $recipientName }}</strong>,
                </p>

                @if($recipientType === 'parent')
                <p style="margin:0 0 16px;font-size:14px;color:#475569;line-height:1.6;">
                    Nous vous informons de la prochaine séance d'informatique de votre enfant <strong>{{ $studentName }}</strong> :
                </p>
                @endif

                <div style="background:#eef2ff;border-left:4px solid #4f46e5;border-radius:10px;padding:16px 18px;margin:0 0 20px;">
                    <div style="font-size:12px;color:#4338ca;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;">
                        Horaire de la séance
                    </div>
                    <div style="font-size:22px;font-weight:800;color:#1e1b4b;margin-top:4px;">
                        @if($sessionDate)
                            {{ $sessionDate }} à {{ $sessionTime }}
                        @else
                            À {{ $sessionTime }}
                        @endif
                    </div>
                    <div style="font-size:13px;color:#334155;margin-top:6px;">
                        Groupe : <strong>{{ $groupName }}</strong>
                        @if($degreeName)
                            • Niveau : <strong>{{ $degreeName }}</strong>
                        @endif
                    </div>
                </div>

                <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px 18px;font-size:14px;line-height:1.65;color:#1e293b;white-space:pre-line;">{{ $messageBody }}</div>

                <p style="margin:24px 0 0;font-size:12px;color:#64748b;line-height:1.5;">
                    Ce message a été envoyé automatiquement par l'administration de Takwa Établissement.
                </p>
            </td>
        </tr>
    </table>
</body>
</html>
