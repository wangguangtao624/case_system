// Keep project access for existing managers whose database role is still "user".
const MANAGER_USERNAMES = ['admin', '张宇慧', '刘济聪'];

export function isManagerUser(user: { username: string; role: string }): boolean {
  return user.role === 'admin' || MANAGER_USERNAMES.includes(user.username);
}
