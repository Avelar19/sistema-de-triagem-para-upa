import test from "node:test";
import assert from "node:assert/strict";
import {
  validateAge,
  validateCpf,
  validateEmail,
  validateName,
  validatePhone,
} from "../src/utils/validators.js";

test("valida nomes com acentos e rejeita nome vazio ou numérico", () => {
  assert.equal(validateName("João D'Ávila"), true);
  assert.equal(validateName(""), false);
  assert.equal(validateName("Maria 2"), false);
});

test("valida formato e dígitos verificadores do CPF", () => {
  assert.equal(validateCpf("529.982.247-25"), true);
  assert.equal(validateCpf("52998224725"), true);
  assert.equal(validateCpf("111.111.111-11"), false);
  assert.equal(validateCpf("529.982.247-26"), false);
});

test("valida telefone brasileiro", () => {
  assert.equal(validatePhone("(11) 91234-5678"), true);
  assert.equal(validatePhone("11912345678"), true);
  assert.equal(validatePhone("123"), false);
});

test("valida e-mail", () => {
  assert.equal(validateEmail("pessoa@example.com"), true);
  assert.equal(validateEmail("pessoa@"), false);
});

test("aceita somente idades inteiras entre zero e 130", () => {
  assert.equal(validateAge(0), true);
  assert.equal(validateAge(130), true);
  assert.equal(validateAge(-1), false);
  assert.equal(validateAge(20.5), false);
});
