// StudentUpsertForm.jsx
import * as z from "zod";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { axiosClient } from "../../../api/axios.js";
import UserApi from "../../../services/api/UserApi.js";
import GroupApi from "../../../services/api/admin/GroupApi.js";

import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage
} from "../../ui/form.js";
import { Input } from "../../ui/input.js";
import { Button } from "../../ui/button.js";
import { Loader } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select.js";
import { toast } from "sonner";

const BLOOD_TYPES = ["O-","O+","A+","A-","B+","B-","AB+","AB-"];

// Use a non-empty sentinel for "no group"
const NO_GROUP_VALUE = "none";

function normalizeGender(raw) {
  const v = String(raw || "").trim().toLowerCase();
  if (v === "f" || v === "female" || v === "féminin" || v === "feminin") return "f";
  return "m";
}

function buildStudentSchema(isUpdate) {
  return z.object({
    firstname: z.string().min(2, "Prénom requis (min. 2 caractères)").max(50),
    lastname: z.string().min(2, "Nom requis (min. 2 caractères)").max(50),
    date_of_birth: z.string().optional().nullable(),
    gender: z.enum(["m", "f"]),
    blood_type: z.string().optional().nullable(),
    student_parent_id: isUpdate
      ? z.string().optional().nullable()
      : z.string().min(1, "Veuillez sélectionner un parent."),
    degree_id: z.string().min(1, "Veuillez sélectionner un niveau."),
    group_id: z.string().optional().nullable(),
    address: isUpdate
      ? z.string().optional().nullable()
      : z.string().min(3, "L'adresse est requise"),
    phone: isUpdate
      ? z.string().optional().nullable()
      : z.string().min(3, "Le téléphone est requis"),
    email: z.string().email("Email invalide").min(2).max(190),
    password: isUpdate
      ? z.union([z.literal(""), z.string().min(8, "Minimum 8 caractères").max(50)]).optional()
      : z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères").max(50),
  });
}

export default function StudentUpsertForm({ handleSubmit, values, onCancel, groups = [] }) {
  const isUpdate = Boolean(values?.id);

  const [parents, setParents] = useState([]);
  const [degrees, setDegrees] = useState([]);
  const [groupsList, setGroupsList] = useState(groups);
  const [parentsLoading, setParentsLoading] = useState(true);
  const [degreesLoading, setDegreesLoading] = useState(true);

  /* ------------------------- Load Parents ------------------------- */
  useEffect(() => {
    let cancelled = false;
    setParentsLoading(true);
    UserApi.parents()
      .then((resp) => {
        if (!cancelled) setParents(resp?.data?.data || []);
      })
      .catch(() => { if (!cancelled) setParents([]); })
      .finally(() => { if (!cancelled) setParentsLoading(false); });
    return () => { cancelled = true; };
  }, []);

  /* ------------------------- Load Degrees ------------------------- */
  useEffect(() => {
    let cancelled = false;
    setDegreesLoading(true);
    axiosClient
      .get("/admin/degrees", { params: { per_page: 1000 } })
      .then((res) => {
        const payload = res?.data?.data ?? res?.data ?? [];
        if (!cancelled) setDegrees(Array.isArray(payload) ? payload : []);
      })
      .catch(() => { if (!cancelled) setDegrees([]); })
      .finally(() => { if (!cancelled) setDegreesLoading(false); });
    return () => { cancelled = true; };
  }, []);

  /* ------------------------- Load Groups ------------------------- */
  useEffect(() => {
    if (groupsList?.length) return;
    GroupApi.list()
      .then((res) => setGroupsList(res?.data ?? []))
      .catch(() => setGroupsList([]));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ------------------------- Mapping ------------------------- */
  const degreeById = useMemo(() => {
    const m = new Map();
    for (const d of degrees) m.set(String(d.id), d);
    return m;
  }, [degrees]);

  const toGroupFieldValue = (raw) =>
    raw == null || raw === "" ? NO_GROUP_VALUE : String(raw);

  /* ------------------------- Form Setup ------------------------- */
  const schema = useMemo(() => buildStudentSchema(isUpdate), [isUpdate]);

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      firstname: values?.firstname || "",
      lastname: values?.lastname || "",
      date_of_birth: values?.date_of_birth || "",
      gender: normalizeGender(values?.gender),
      blood_type: values?.blood_type || BLOOD_TYPES[0],
      student_parent_id: values?.student_parent_id?.toString() || "",
      degree_id: values?.degree_id?.toString() || "",
      group_id: toGroupFieldValue(values?.group_id), // "none" by default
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
      student_parent_id: values?.student_parent_id?.toString() || "",
      degree_id: values?.degree_id?.toString() || "",
      group_id: toGroupFieldValue(values?.group_id),
      address: values?.address || "",
      phone: values?.phone || "",
      email: values?.email || "",
      password: "",
      id: values?.id || undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values?.id, values?.gender]);

  const { setError, formState: { isSubmitting } } = form;

  /* ------------------------- Submit ------------------------- */
  const onSubmit = async (formData) => {
    const loader = toast.loading(isUpdate ? "Mise à jour de l’élève..." : "Création de l’élève...");
    try {
      const payload = { ...formData, role: "student", gender: normalizeGender(formData.gender) };
      if (!payload.password || !String(payload.password).trim()) {
        delete payload.password;
      }
      if (isUpdate) payload.id = values.id;

      ["firstname","lastname","email","address","phone"].forEach((k) => {
        if (typeof payload[k] === "string") payload[k] = payload[k].trim();
      });
      if (isUpdate && !payload.address) delete payload.address;
      if (isUpdate && !payload.phone) payload.phone = null;

      const dob = (payload.date_of_birth ?? "").trim();
      if (!dob || dob === "0000-00-00") delete payload.date_of_birth;
      else payload.date_of_birth = dob;

      const degreeId = parseInt(payload.degree_id, 10);
      const rawParentId = payload.student_parent_id ? parseInt(payload.student_parent_id, 10) : NaN;

      // map "none" -> null, otherwise parse
      const groupId =
        payload.group_id && payload.group_id !== NO_GROUP_VALUE
          ? parseInt(payload.group_id, 10)
          : null;

      if (!Number.isFinite(degreeId)) {
        setError("degree_id", { message: "Niveau invalide." });
        toast.error("Veuillez sélectionner un niveau.");
        return;
      }
      if (!isUpdate && !Number.isFinite(rawParentId)) {
        setError("student_parent_id", { message: "Parent invalide." });
        toast.error("Veuillez sélectionner un parent.");
        return;
      }

      payload.degree_id = degreeId;
      payload.student_parent_id = Number.isFinite(rawParentId) ? rawParentId : null;
      payload.group_id = groupId;

      const d = degreeById.get(String(degreeId));
      if (d?.slug) payload.degree = d.slug;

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
          form.setError(field, { message: (messages || []).join(", ") });
        });
      } else {
        toast.error(error?.response?.data?.message || "Unexpected error occurred.");
      }
    } finally {
      toast.dismiss(loader);
    }
  };

  /* ------------------------- Render ------------------------- */
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {/* identity */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="firstname"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Prénom</FormLabel>
                <FormControl><Input {...field} autoComplete="given-name" /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="lastname"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nom</FormLabel>
                <FormControl><Input {...field} autoComplete="family-name" /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* date + gender + blood */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField
            control={form.control}
            name="date_of_birth"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date de naissance</FormLabel>
                <FormControl><Input type="date" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="gender"
            render={({ field }) => (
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
            )}
          />
          <FormField
            control={form.control}
            name="blood_type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Groupe sanguin</FormLabel>
                <Select disabled={isSubmitting} onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Choisir" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {BLOOD_TYPES.map((bt) => <SelectItem key={bt} value={bt}>{bt}</SelectItem>)}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* degree + group + parent */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField
            control={form.control}
            name="degree_id"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Niveau</FormLabel>
                <Select disabled={degreesLoading || isSubmitting} onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={degreesLoading ? "Chargement…" : "Sélectionner un niveau"} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {degreesLoading && <SelectItem value="loading" disabled>Chargement…</SelectItem>}
                    {!degreesLoading && degrees.length === 0 && (
                      <SelectItem value="no-degrees" disabled>Aucun niveau</SelectItem>
                    )}
                    {!degreesLoading && degrees.map((degree) => (
                      <SelectItem key={degree.id} value={String(degree.id)}>
                        {degree.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="group_id"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Groupe (optionnel)</FormLabel>
                <Select disabled={isSubmitting} onValueChange={field.onChange} value={field.value || NO_GROUP_VALUE}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Aucun groupe" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {/* use non-empty sentinel for "none" */}
                    <SelectItem value={NO_GROUP_VALUE}>Aucun</SelectItem>
                    {groupsList?.map((g) => (
                      <SelectItem key={g.id} value={String(g.id)}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="student_parent_id"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Parent</FormLabel>
                <Select disabled={parentsLoading || isSubmitting} onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={parentsLoading ? "Chargement…" : "Sélectionner un parent"} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {parentsLoading && <SelectItem value="loading" disabled>Chargement…</SelectItem>}
                    {!parentsLoading && parents.length === 0 && (
                      <SelectItem value="no-parents" disabled>Aucun parent</SelectItem>
                    )}
                    {!parentsLoading && parents.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.firstname} {p.lastname}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* contact */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="address"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Adresse</FormLabel>
                <FormControl><Input {...field} autoComplete="street-address" /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Téléphone</FormLabel>
                <FormControl><Input type="tel" {...field} autoComplete="tel" /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* account */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl><Input type="email" {...field} autoComplete="email" /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {!isUpdate ? (
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mot de passe</FormLabel>
                  <FormControl><Input type="password" {...field} autoComplete="new-password" /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : (
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nouveau mot de passe (optionnel)</FormLabel>
                  <FormControl>
                    <Input type="password" {...field} placeholder="Laisser vide pour conserver" autoComplete="new-password" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>

        {/* buttons */}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader className="mr-2 animate-spin" />}
            {isUpdate ? "Mettre à jour" : "Créer"}
          </Button>
          {isUpdate && onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>Annuler</Button>
          )}
        </div>
      </form>
    </Form>
  );
}
