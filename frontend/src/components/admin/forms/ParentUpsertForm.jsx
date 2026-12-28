import * as z from "zod";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage
} from "../../ui/form.js";
import { Input } from "../../ui/input.js";
import { Button } from "../../ui/button.js";
import { Loader } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select.js";
import { Textarea } from "../../ui/textarea.js";
import { toast } from "sonner";

const BLOOD_TYPES = ["O-","O+","A+","A-","B+","B-","AB+","AB-"];

function normalizeGender(raw) {
  const v = String(raw || "").trim().toLowerCase();
  if (v === "f" || v === "female" || v === "féminin" || v === "feminin") return "f";
  return "m";
}

function buildParentSchema(isUpdate) {
  return z.object({
    firstname: z.string().min(2, "Prénom requis").max(50),
    lastname: z.string().min(2, "Nom requis").max(50),
    date_of_birth: z.string().optional().nullable(),
    gender: z.enum(["m", "f"]).default("m"),
    blood_type: z.string().optional().nullable(),
    address: isUpdate ? z.string().optional().nullable() : z.string().min(3, "Adresse requise"),
    phone: isUpdate ? z.string().optional().nullable() : z.string().min(3, "Téléphone requis"),
    email: z.string().email("Email invalide").min(2).max(190),
    password: isUpdate
      ? z.union([z.literal(""), z.string().min(8, "Minimum 8 caractères").max(50)]).optional()
      : z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères").max(50),
  });
}

export default function ParentUpsertForm({ handleSubmit, values, onCancel }) {
  const isUpdate = Boolean(values?.id);
  const schema = useMemo(() => buildParentSchema(isUpdate), [isUpdate]);

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      firstname: values?.firstname || "",
      lastname: values?.lastname || "",
      date_of_birth: values?.date_of_birth || "",
      gender: normalizeGender(values?.gender),
      blood_type: values?.blood_type || BLOOD_TYPES[0],
      address: values?.address || "",
      phone: values?.phone || "",
      email: values?.email || "",
      password: "",
      id: values?.id || undefined,
    },
  });

  useEffect(() => {
    form.reset({
      firstname: values?.firstname || "",
      lastname: values?.lastname || "",
      date_of_birth: values?.date_of_birth || "",
      gender: normalizeGender(values?.gender),
      blood_type: values?.blood_type || BLOOD_TYPES[0],
      address: values?.address || "",
      phone: values?.phone || "",
      email: values?.email || "",
      password: "",
      id: values?.id || undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values?.id, values?.gender]);

  const { setError, formState: { isSubmitting } } = form;

  const onSubmit = async (formData) => {
    const loader = toast.loading(isUpdate ? "Mise à jour du parent..." : "Création du parent...");
    try {
      const payload = { ...formData, role: "parent", gender: normalizeGender(formData.gender) };
      if (!payload.password || !String(payload.password).trim()) {
        delete payload.password;
      }
      if (isUpdate) payload.id = values.id;

      // Trim scalar strings
      ["firstname","lastname","email","address","phone"].forEach((k) => {
        if (typeof payload[k] === "string") payload[k] = payload[k].trim();
      });
      if (isUpdate && !payload.phone) payload.phone = null;

      // Normalize date: "" or "0000-00-00" -> remove (backend treats missing as null)
      const dob = (payload.date_of_birth ?? "").trim();
      if (!dob || dob === "0000-00-00") {
        delete payload.date_of_birth;
      } else {
        payload.date_of_birth = dob; // YYYY-MM-DD from <input type="date">
      }

      const { status, data } = await handleSubmit(payload);
      if (status === 200 || status === 201) {
        toast.success(data?.message || "Enregistré !");
        form.reset();
        onCancel?.();
      }
    } catch (error) {
      const responseErrors = error?.response?.data?.errors;
      if (responseErrors) {
        Object.entries(responseErrors).forEach(([field, messages]) => {
          setError(field, { message: (messages || []).join(", ") });
        });
      } else {
        toast.error(error?.response?.data?.message || "Unexpected error occurred.");
      }
    } finally {
      toast.dismiss(loader);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {/* identity */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField control={form.control} name="firstname" render={({ field }) => (
            <FormItem>
              <FormLabel>Prénom</FormLabel>
              <FormControl><Input {...field} autoComplete="given-name" /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="lastname" render={({ field }) => (
            <FormItem>
              <FormLabel>Nom</FormLabel>
              <FormControl><Input {...field} autoComplete="family-name" /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
        </div>

        {/* date + gender + blood */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField control={form.control} name="date_of_birth" render={({ field }) => (
            <FormItem>
              <FormLabel>Date de naissance</FormLabel>
              <FormControl><Input type="date" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="gender" render={({ field }) => (
            <FormItem>
              <FormLabel>Sexe</FormLabel>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={field.value === "m"}
                  onClick={() => field.onChange("m")}
                  className={`h-10 rounded-lg border text-sm font-medium transition ${
                    field.value === "m"
                      ? "border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300"
                      : "border-input bg-background text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  Masculin
                </button>
                <button
                  type="button"
                  aria-pressed={field.value === "f"}
                  onClick={() => field.onChange("f")}
                  className={`h-10 rounded-lg border text-sm font-medium transition ${
                    field.value === "f"
                      ? "border-pink-500 bg-pink-500/15 text-pink-700 dark:text-pink-300"
                      : "border-input bg-background text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  Féminin
                </button>
              </div>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="blood_type" render={({ field }) => (
            <FormItem>
              <FormLabel>Groupe sanguin</FormLabel>
              <Select disabled={isSubmitting} onValueChange={field.onChange} value={field.value}>
                <FormControl><SelectTrigger><SelectValue placeholder="Choisir" /></SelectTrigger></FormControl>
                <SelectContent>
                  {BLOOD_TYPES.map((bt) => <SelectItem key={bt} value={bt}>{bt}</SelectItem>)}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )} />
        </div>

        {/* contact */}
        <FormField control={form.control} name="address" render={({ field }) => (
          <FormItem>
            <FormLabel>Adresse</FormLabel>
            <FormControl><Textarea rows={3} {...field} autoComplete="street-address" /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField control={form.control} name="phone" render={({ field }) => (
            <FormItem>
              <FormLabel>Téléphone</FormLabel>
              <FormControl><Input type="tel" {...field} autoComplete="tel" /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="email" render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl><Input type="email" {...field} autoComplete="email" /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
        </div>

        {/* password */}
        {!isUpdate ? (
          <FormField control={form.control} name="password" render={({ field }) => (
            <FormItem>
              <FormLabel>Mot de passe</FormLabel>
              <FormControl><Input type="password" {...field} autoComplete="new-password" /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
        ) : (
          <FormField control={form.control} name="password" render={({ field }) => (
            <FormItem>
              <FormLabel>Nouveau mot de passe (optionnel)</FormLabel>
              <FormControl><Input type="password" {...field} placeholder="Laisser vide" autoComplete="new-password" /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
        )}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="mt-2" disabled={isSubmitting}>
            {isSubmitting && <Loader className="mr-2 animate-spin" />}
            {isUpdate ? "Mettre à jour" : "Créer"}
          </Button>
          {isUpdate && onCancel && (
            <Button type="button" variant="outline" className="mt-2" onClick={onCancel}>
              Annuler
            </Button>
          )}
        </div>
      </form>
    </Form>
  );
}
