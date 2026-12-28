// frontend/src/components/admin/forms/AdminUpsertForm.jsx
import { useEffect, useState } from "react";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";

function normalizeGender(raw) {
  const v = String(raw || "").trim().toLowerCase();
  if (v === "f" || v === "female" || v === "féminin" || v === "feminin") return "f";
  return "m";
}

export default function AdminUpsertForm({
  mode = "create",          // "create" | "edit"
  initial = null,           // { id, firstname, lastname, email, gender, phone }
  submitting = false,
  onSubmit,                 // (values) => Promise|void
  onCancel,                 // () => void
}) {
  const [values, setValues] = useState({
    firstname: "",
    lastname: "",
    email: "",
    gender: "m",
    phone: "",
    password: "",          // optional when edit
  });
  const [errors, setErrors] = useState(null);

  useEffect(() => {
    if (initial && mode === "edit") {
      setValues({
        firstname: initial.firstname || "",
        lastname: initial.lastname || "",
        email: initial.email || "",
        gender: normalizeGender(initial.gender),
        phone: initial.phone || "",
        password: "",
      });
    } else if (mode === "create") {
      setValues({
        firstname: "",
        lastname: "",
        email: "",
        gender: "m",
        phone: "",
        password: "",
      });
    }
    setErrors(null);
  }, [initial, mode]);

  function setField(k, v) {
    setValues((prev) => ({ ...prev, [k]: v }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors(null);

    const firstname = values.firstname.trim();
    const lastname = values.lastname.trim();
    const email = values.email.trim();
    const password = values.password;

    if (!firstname || !lastname || !email) {
      setErrors({ _error: ["Veuillez renseigner le prénom, le nom et l'e-mail."] });
      return;
    }
    if (mode === "create" && password.length < 8) {
      setErrors({ password: ["Le mot de passe doit contenir au moins 8 caractères."] });
      return;
    }
    if (mode === "edit" && password.length > 0 && password.length < 8) {
      setErrors({ password: ["Le nouveau mot de passe doit contenir au moins 8 caractères (ou laissez le champ vide)."] });
      return;
    }

    const payload = {
      firstname,
      lastname,
      email,
      gender: values.gender,
      phone: values.phone.trim() || null,
    };
    if (mode === "create" || password.length > 0) {
      payload.password = password;
    }

    try {
      await onSubmit?.(payload);
      if (mode === "create") {
        setValues({
          firstname: "",
          lastname: "",
          email: "",
          gender: "m",
          phone: "",
          password: "",
        });
      }
    } catch (err) {
      const data = err?.response?.data;
      setErrors(data?.errors || { _error: [data?.message || "Erreur inconnue."] });
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Prénom</Label>
          <Input
            value={values.firstname}
            onChange={(e) => setField("firstname", e.target.value)}
            placeholder="Ex. Amine"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label>Nom</Label>
          <Input
            value={values.lastname}
            onChange={(e) => setField("lastname", e.target.value)}
            placeholder="Ex. Ben Ali"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Sexe</Label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={values.gender === "m"}
              onClick={() => setField("gender", "m")}
              className={`h-10 rounded-lg border text-sm font-medium transition ${
                values.gender === "m"
                  ? "border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300"
                  : "border-input bg-background text-muted-foreground hover:bg-muted/50"
              }`}
            >
              Masculin
            </button>
            <button
              type="button"
              aria-pressed={values.gender === "f"}
              onClick={() => setField("gender", "f")}
              className={`h-10 rounded-lg border text-sm font-medium transition ${
                values.gender === "f"
                  ? "border-pink-500 bg-pink-500/15 text-pink-700 dark:text-pink-300"
                  : "border-input bg-background text-muted-foreground hover:bg-muted/50"
              }`}
            >
              Féminin
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Téléphone (optionnel)</Label>
          <Input
            type="tel"
            value={values.phone}
            onChange={(e) => setField("phone", e.target.value)}
            placeholder="0612345678"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Email</Label>
        <Input
          type="email"
          value={values.email}
          onChange={(e) => setField("email", e.target.value)}
          placeholder="admin@takwa.com"
          required
        />
      </div>

      {mode === "create" ? (
        <div className="space-y-1.5">
          <Label>Mot de passe (min. 8 caractères)</Label>
          <Input
            type="password"
            value={values.password}
            onChange={(e) => setField("password", e.target.value)}
            placeholder="••••••••"
            required
            minLength={8}
            autoComplete="new-password"
          />
        </div>
      ) : (
        <div className="space-y-1.5">
          <Label>Nouveau mot de passe (optionnel)</Label>
          <Input
            type="password"
            value={values.password}
            onChange={(e) => setField("password", e.target.value)}
            placeholder="Laisser vide pour conserver le mot de passe actuel"
            autoComplete="new-password"
          />
        </div>
      )}

      {errors && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
          <ul className="list-disc ml-4">
            {Object.entries(errors).map(([k, arr], i) => (
              <li key={i}>{Array.isArray(arr) ? arr[0] : String(arr)}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Annuler
          </Button>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting ? "Enregistrement..." : mode === "create" ? "Créer l'administrateur" : "Mettre à jour"}
        </Button>
      </div>
    </form>
  );
}
