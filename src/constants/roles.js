export const USER_ROLES = Object.freeze({
  STUDENT: "student",
  EMPLOYER: "employer",
  ADMIN: "admin",
});

export const REGISTRABLE_ROLES = Object.freeze([
  USER_ROLES.STUDENT,
  USER_ROLES.EMPLOYER,
]);
