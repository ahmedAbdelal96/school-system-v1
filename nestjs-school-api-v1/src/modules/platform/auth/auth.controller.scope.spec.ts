import 'reflect-metadata';
import { AuthController } from './auth.controller';

describe('auth context scope', () => {
  it('allows an authenticated company operator to read their own auth context without choosing a school', () => {
    expect(Reflect.getMetadata('auth:schoolScoped', AuthController.prototype.me)).toBe(false);
  });
});
