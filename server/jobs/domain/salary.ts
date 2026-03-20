import {
    tryCreateCurrencyCode,
    type CurrencyCode,
} from "@/common/domain/values/finance";
import { err, ok, type Result } from "neverthrow";
import type { JobValidationError } from "./validation";

export type Salary = SalaryRange | ExactSalary;
export type CreateSalaryInput = CreateSalaryRangeInput | CreateExactSalaryInput;

export interface CreateSalaryRangeInput {
    kind: "range";
    min: number;
    max: number;
    currency: string;
    interval: SalaryInterval;
}

export interface CreateExactSalaryInput {
    kind: "exact";
    value: number;
    currency: string;
    interval: SalaryInterval;
}

export interface SalaryRange {
    kind: "range";
    min: number;
    max: number;
    currency: CurrencyCode;
    interval: SalaryInterval;
}

export interface ExactSalary {
    kind: "exact";
    value: number;
    currency: CurrencyCode;
    interval: SalaryInterval;
}

export type SalaryInterval = "hourly" | "weekly" | "monthly" | "yearly";

export const tryCreateSalary = (
    salary: CreateSalaryInput,
): Result<Salary, JobValidationError[]> => {
    const currencyResult = tryCreateCurrencyCode(salary.currency).mapErr(
        (message) => [{ field: "salary.currency", message }],
    );

    const numericErrors =
        salary.kind === "exact"
            ? validateFinitePositiveNumber("salary.value", salary.value)
            : [
                  ...validateFinitePositiveNumber("salary.min", salary.min),
                  ...validateFinitePositiveNumber("salary.max", salary.max),
                  ...(salary.min <= salary.max
                      ? []
                      : [
                            {
                                field: "salary",
                                message:
                                    "salary.min must be less than or equal to salary.max",
                            },
                        ]),
              ];

    const errors = [...resultErrors(currencyResult), ...numericErrors];

    if (errors.length > 0) {
        return err(errors);
    }

    return ok({
        ...salary,
        currency: currencyResult._unsafeUnwrap(),
    });
};

const validateFinitePositiveNumber = (
    field: string,
    value: number,
): JobValidationError[] =>
    Number.isFinite(value) && value > 0
        ? []
        : [{ field, message: `${field} must be a positive finite number` }];

const resultErrors = <T>(
    result: Result<T, JobValidationError[]>,
): JobValidationError[] => (result.isErr() ? result.error : []);
