import { getAuthErrorMessage, isUniversityEmail } from '../src/utils/authHelpers';

test.each(['student@harvard.edu', 'STUDENT@STANFORD.EDU', 'faculty@saveetha.com', ' me@saveetha.com '])(
  'accepts university email "%s"',
  (email) => expect(isUniversityEmail(email)).toBe(true),
);

test.each(['me@gmail.com', 'me@yahoo.com', 'me@saveetha.com.evil.com', 'me@notsaveetha.com', '', null])(
  'rejects other email "%s"',
  (email) => expect(isUniversityEmail(email)).toBe(false),
);

test('login errors use plain words and never show raw Firebase text', () => {
  expect(getAuthErrorMessage({ code: 'auth/invalid-credential' })).toBe('Incorrect email or password.');
  expect(getAuthErrorMessage({ code: 'auth/new-code', message: 'Firebase: Error' }, 'Try again.')).toBe('Try again.');
});
