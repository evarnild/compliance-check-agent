// An applicability rule is data: the device facts that must all match. `{}`
// always applies (§2 spec, B5). Only the brief's four facts exist.
import { z } from 'zod';

export const DEVICE_CLASSES = ['I', 'IIa', 'IIb', 'III'] as const;

export const ruleSchema = z.strictObject({
  class: z.array(z.enum(DEVICE_CLASSES)).nonempty().optional(),
  is_active: z.boolean().optional(),
  has_software: z.boolean().optional(),
  is_sterile: z.boolean().optional(),
});
export type ApplicabilityRule = z.infer<typeof ruleSchema>;

export interface DeviceFacts {
  class: (typeof DEVICE_CLASSES)[number];
  is_active: boolean;
  has_software: boolean;
  is_sterile: boolean;
}

export function appliesTo(rule: ApplicabilityRule, device: DeviceFacts): boolean {
  const flags = ['is_active', 'has_software', 'is_sterile'] as const;
  if (rule.class && !rule.class.includes(device.class)) return false;
  return flags.every((fact) => rule[fact] === undefined || rule[fact] === device[fact]);
}
