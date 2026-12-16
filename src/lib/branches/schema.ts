import { z } from "zod";

/** Cookie holding the branch the user is working in; absent/empty = all branches. */
export const BRANCH_COOKIE = "dentra-branch";

const trimmedOptional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "Keep it shorter")
    .optional()
    .transform((value) => (value ? value : undefined));

export const branchFormSchema = z.object({
  name: z.string().trim().min(1, "Enter the branch name").max(80, "Keep it under 80 characters"),
  address: trimmedOptional(300),
  phone: trimmedOptional(40),
});

export type BranchFormValues = z.infer<typeof branchFormSchema>;

export function branchFormValuesFromFormData(formData: FormData) {
  const str = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : undefined;
  };
  return { name: str("name") ?? "", address: str("address"), phone: str("phone") };
}

export interface BranchOption {
  id: string;
  name: string;
  isDefault: boolean;
}
