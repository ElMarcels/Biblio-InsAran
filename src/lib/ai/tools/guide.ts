import "server-only";

import { z } from "zod";

import { DEFAULT_LOAN_DAYS, READER_MAX_RENEWALS } from "../../constants";
import type { AssistantTool } from "../types";

export const libraryGuideTools: AssistantTool[] = [
  {
    name: "guia_biblioteca",
    description:
      "Consulta las normas y pasos de la biblioteca que están confirmados en la configuración del centro. Si un dato no está configurado, indícalo y deriva al personal en vez de inventar una norma.",
    parameters: z.object({
      topic: z
        .enum(["general", "loans", "renewals", "reservations", "reader_account"])
        .optional(),
    }),
    async execute(args) {
      return {
        result: {
          topic: args.topic ?? "general",
          confirmedRules: {
            defaultLoanDays: DEFAULT_LOAN_DAYS,
            maximumRenewalsPerLoan: READER_MAX_RENEWALS,
          },
          usefulPaths: {
            catalog: "/catalogo",
            readerAccount: "/mi-biblioteca",
            readerLoans: "/mi-biblioteca/prestamos",
          },
          notConfigured:
            "No hay una regla central configurada sobre el máximo de préstamos simultáneos, excepciones de calendario ni prioridades especiales de reserva. No afirmes límites para esos casos; recomienda consultar al personal.",
        },
      };
    },
  },
];