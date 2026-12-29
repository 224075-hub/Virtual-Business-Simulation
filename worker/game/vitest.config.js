// The files end in .tests.js (not .test.js) so that the login tests in
// worker/ do not run them too. They need a different test setup.
export default { test: { include: ['tests/*.tests.js'] } }
