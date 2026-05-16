// MongoDB model removed. Users are now stored in PostgreSQL table `users`.
export type UserRole =
  | "super_admin"
  | "org_admin"
  | "business_starter"
  | "company_rep"
  | "producer"
  | "distributor"
  | "retailer"
  | "consumer";
