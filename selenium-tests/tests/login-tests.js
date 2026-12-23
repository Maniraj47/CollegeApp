/**
 * ============================================================================
 * College Hub Web Frontend - Selenium E2E Automation Test Suite
 * ============================================================================
 * File: selenium-tests/tests/login-tests.js
 * Description: End-to-End functional, UI, validation, and accessibility tests
 *              for the College Hub Web Login screen using Selenium WebDriver.
 * 
 * Target Application: College Hub (React web app + Firebase Auth)
 * Author: Automated QA Test Engineering
 * Version: 1.0.0
 * ============================================================================
 */

const assert = require('assert/strict');
const { Builder, By, Key, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const fs = require('fs');
const path = require('path');
const { writeTestSummary } = require('../../scripts/ci-summary');

// ============================================================================
// CONFIGURATION & CONSTANTS
// ============================================================================
const CONFIG = {
  baseUrl: process.env.APP_URL || 'http://localhost:3000', // port set in vite.config.mts
  headless: process.env.HEADLESS === 'true',
  waitMs: 10000,
  screenshotDir: path.resolve(__dirname, '../screenshots'),
  universityEmailHint: 'Use your university email (.edu or @saveetha.com).',
};

// Ensure screenshot directory exists
if (!fs.existsSync(CONFIG.screenshotDir)) {
  fs.mkdirSync(CONFIG.screenshotDir, { recursive: true });
}

// ============================================================================
// TEST LOGGER UTILITY
// ============================================================================
const Logger = {
  info: (msg) => console.log(`\x1b[36m[INFO]\x1b[0m ${new Date().toISOString().substring(11, 19)} - ${msg}`),
  pass: (msg) => console.log(`\x1b[32m[PASS]\x1b[0m ${new Date().toISOString().substring(11, 19)} - ${msg}`),
  fail: (msg) => console.log(`\x1b[31m[FAIL]\x1b[0m ${new Date().toISOString().substring(11, 19)} - ${msg}`),
  warn: (msg) => console.log(`\x1b[33m[WARN]\x1b[0m ${new Date().toISOString().substring(11, 19)} - ${msg}`),
  suite: (msg) => console.log(`\n\x1b[35m===============================================================\x1b[0m\n\x1b[1m\x1b[35m[SUITE]\x1b[0m \x1b[1m${msg}\x1b[0m\n\x1b[35m===============================================================\x1b[0m`),
};

// ============================================================================
// PAGE OBJECT MODEL: LoginPage
// ============================================================================
class LoginPage {
  /**
   * @param {import('selenium-webdriver').WebDriver} driver
   */
  constructor(driver) {
    this.driver = driver;
    this.locators = {
      heading: By.xpath("//h1[normalize-space()='College Hub']"),
      googleButton: By.xpath("//button[contains(., 'Continue with Google')]"),
      signInTab: By.xpath("//button[@type='button'][normalize-space()='Sign In']"),
      createAccountTab: By.xpath("//button[@type='button'][normalize-space()='Create Account']"),
      nameInput: By.css("input[type='text']"),
      emailInput: By.css("input[type='email']"),
      passwordInput: By.css("input[type='password']"),
      forgotPassword: By.xpath("//button[contains(., 'Forgot password?')]"),
      submit: By.css("button[type='submit']"),
      errorBanner: By.xpath("//div[starts-with(normalize-space(), '⚠') and not(div)]"),
    };
  }

  async open() {
    await this.driver.get(CONFIG.baseUrl);
    await this.find('heading');
  }

  async find(name) {
    const el = await this.driver.wait(until.elementLocated(this.locators[name]), CONFIG.waitMs, `${name} not found`);
    return this.driver.wait(until.elementIsVisible(el), CONFIG.waitMs, `${name} not visible`);
  }

  async exists(name) {
    return (await this.driver.findElements(this.locators[name])).length > 0;
  }

  async click(name) {
    await (await this.find(name)).click();
  }

  async type(name, text) {
    await (await this.find(name)).sendKeys(text);
  }

  async errorText() {
    return (await this.find('errorBanner')).getText();
  }

  async expectUniversityEmailHint() {
    const text = await this.errorText();
    assert.ok(text.includes(CONFIG.universityEmailHint), `page said: ${text}`);
  }

  /** Reads one flag of the browser's own form check, such as valueMissing. */
  async validity(name, flag) {
    return this.driver.executeScript('return arguments[0].validity[arguments[1]];', await this.find(name), flag);
  }

  async bodyText() {
    return (await this.driver.findElement(By.css('body'))).getText();
  }

  async signUpWith({ name, email, password }) {
    await this.open();
    await this.click('createAccountTab');
    await this.type('nameInput', name);
    await this.type('emailInput', email);
    await this.type('passwordInput', password);
    await this.click('submit');
  }

  async takeScreenshot(testName) {
    const filePath = path.join(CONFIG.screenshotDir, `${testName}_${Date.now()}.png`);
    fs.writeFileSync(filePath, await this.driver.takeScreenshot(), 'base64');
    Logger.info(`Screenshot captured: ${filePath}`);
  }
}

// ============================================================================
// TEST RUNNER FRAMEWORK
// ============================================================================
class TestRunner {
  constructor() {
    this.tests = [];
    this.results = {
      passed: 0,
      failed: 0,
      total: 0,
      details: [],
    };
    this.driver = null;
    this.loginPage = null;
  }

  register(suiteName, testId, testTitle, testFn) {
    this.tests.push({ suiteName, testId, testTitle, testFn });
  }

  async initDriver() {
    Logger.info('Initializing Chrome WebDriver instance...');
    const options = new chrome.Options();
    if (CONFIG.headless) {
      options.addArguments('--headless=new');
    }
    options.addArguments('--disable-gpu');
    options.addArguments('--no-sandbox');
    options.addArguments('--disable-dev-shm-usage');
    options.addArguments('--window-size=1280,800');

    this.driver = await new Builder()
      .forBrowser('chrome')
      .setChromeOptions(options)
      .build();

    await this.driver.manage().setTimeouts({ pageLoad: 30000 });

    // Keeps the tests away from the live accounts, even when a form check is broken.
    await this.driver.sendDevToolsCommand('Network.enable', {});
    await this.driver.sendDevToolsCommand('Network.setBlockedURLs', { urls: ['*googleapis.com/v1*', '*firestore.googleapis.com*'] });

    this.loginPage = new LoginPage(this.driver);
  }

  async teardown() {
    if (this.driver) {
      Logger.info('Closing WebDriver session...');
      await this.driver.quit();
    }
  }

  async runAll() {
    await this.initDriver();
    let currentSuite = '';

    for (const test of this.tests) {
      if (test.suiteName !== currentSuite) {
        currentSuite = test.suiteName;
        Logger.suite(currentSuite);
      }

      this.results.total++;
      const startTime = Date.now();
      try {
        await test.testFn(this.loginPage, this.driver);
        const duration = Date.now() - startTime;
        Logger.pass(`[${test.testId}] ${test.testTitle} (${duration}ms)`);
        this.results.passed++;
        this.results.details.push({
          id: test.testId,
          title: test.testTitle,
          suite: test.suiteName,
          status: 'PASSED',
          durationMs: duration,
        });
      } catch (err) {
        const duration = Date.now() - startTime;
        Logger.fail(`[${test.testId}] ${test.testTitle} (${duration}ms) -> ${err.message}`);
        await this.loginPage.takeScreenshot(test.testId);
        this.results.failed++;
        this.results.details.push({
          id: test.testId,
          title: test.testTitle,
          suite: test.suiteName,
          status: 'FAILED',
          durationMs: duration,
          error: err.message,
        });
      }
    }

    await this.teardown();
    this.printSummary();
    writeTestSummary('Web login tests (Selenium, real Chrome)', this.results.details.map((test) => ({
      suite: test.suite,
      title: test.title,
      passed: test.status === 'PASSED',
      error: test.error,
    })));
    return this.results;
  }

  printSummary() {
    console.log('\n===============================================================');
    console.log('                 TEST EXECUTION SUMMARY                        ');
    console.log('===============================================================');
    console.log(`Total Executed: ${this.results.total}`);
    console.log(`Passed:         \x1b[32m${this.results.passed}\x1b[0m`);
    console.log(`Failed:         \x1b[31m${this.results.failed}\x1b[0m`);
    console.log(`Success Rate:   ${((this.results.passed / (this.results.total || 1)) * 100).toFixed(1)}%`);
    console.log('===============================================================\n');
  }
}

// ============================================================================
// TEST DEFINITIONS
// Each test drives the real page. None of them signs in, and initDriver blocks
// Firebase, so no test can reach the live accounts.
// ============================================================================
const runner = new TestRunner();

const PAGE = 'Page';
runner.register(PAGE, 'TC_PAGE_001', 'Page opens with the College Hub title', async (page, driver) => {
  await page.open();
  assert.match(await driver.getTitle(), /College Hub/);
});
runner.register(PAGE, 'TC_PAGE_002', 'Google button is shown and enabled', async (page) => {
  await page.open();
  assert.ok(await (await page.find('googleButton')).isEnabled());
});
runner.register(PAGE, 'TC_PAGE_003', 'No demo, test or instant login is offered', async (page) => {
  await page.open();
  assert.doesNotMatch(await page.bodyText(), /demo|test login|instant|quick login/i);
});
runner.register(PAGE, 'TC_PAGE_004', 'App pages stay hidden before login', async (page) => {
  await page.open();
  assert.doesNotMatch(await page.bodyText(), /Campus Pulse|Marketplace|Directory/);
});
runner.register(PAGE, 'TC_PAGE_005', 'Page is ready in under 5 seconds', async (page, driver) => {
  await page.open();
  const ms = await driver.executeScript("return performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd;");
  assert.ok(ms > 0 && ms < 5000, `took ${Math.round(ms)}ms`);
});

runner.register(PAGE, 'TC_PAGE_006', 'These tests cannot reach the live accounts', async (page, driver) => {
  await page.open();
  const reached = await driver.executeAsyncScript(`
    const done = arguments[arguments.length - 1];
    const hosts = ['identitytoolkit.googleapis.com/v1/projects', 'securetoken.googleapis.com/v1/token', 'firestore.googleapis.com/'];
    Promise.all(hosts.map((host) => fetch('https://' + host, { mode: 'no-cors' }).then(() => host, () => null))).then((all) => done(all.filter(Boolean)));
  `);
  assert.deepEqual(reached, []);
});

const TABS = 'Sign in and create account';
runner.register(TABS, 'TC_TAB_001', 'Create Account asks for the full name', async (page) => {
  await page.open();
  assert.equal(await page.exists('nameInput'), false);
  await page.click('createAccountTab');
  await page.find('nameInput');
  assert.equal(await page.exists('forgotPassword'), false);
});
runner.register(TABS, 'TC_TAB_002', 'Sign In hides the full name again', async (page) => {
  await page.open();
  await page.click('createAccountTab');
  await page.click('signInTab');
  await page.find('forgotPassword');
  assert.equal(await page.exists('nameInput'), false);
});
runner.register(TABS, 'TC_TAB_003', 'Changing tab clears an old error', async (page) => {
  await page.open();
  await page.click('forgotPassword');
  await page.find('errorBanner');
  await page.click('createAccountTab');
  assert.equal(await page.exists('errorBanner'), false);
});

const FORM = 'Form checks';
runner.register(FORM, 'TC_FORM_001', 'Empty form is not sent', async (page) => {
  await page.open();
  await page.click('submit');
  assert.equal(await page.validity('emailInput', 'valueMissing'), true);
  assert.equal(await (await page.find('submit')).getText(), 'Sign In');
});
runner.register(FORM, 'TC_FORM_002', 'Text that is not an email is refused', async (page) => {
  await page.open();
  await page.type('emailInput', 'not-an-email');
  await page.type('passwordInput', 'secret123');
  await page.click('submit');
  assert.equal(await page.validity('emailInput', 'typeMismatch'), true);
});
runner.register(FORM, 'TC_FORM_003', 'Password under 6 characters is refused', async (page) => {
  await page.signUpWith({ name: 'Test Student', email: 'student@college.edu', password: '12345' });
  assert.equal(await page.validity('passwordInput', 'tooShort'), true);
});
runner.register(FORM, 'TC_FORM_004', 'Full name of only spaces is refused', async (page) => {
  await page.signUpWith({ name: '   ', email: 'student@college.edu', password: 'secret123' });
  assert.match(await page.errorText(), /Please provide your full name/);
});
runner.register(FORM, 'TC_FORM_005', 'Forgot password asks for the email first', async (page) => {
  await page.open();
  await page.click('forgotPassword');
  assert.match(await page.errorText(), /Enter your email above/);
});

const EMAIL = 'University email only';
[
  ['TC_EMAIL_001', 'student@gmail.com'],
  ['TC_EMAIL_002', 'student@yahoo.com'],
  ['TC_EMAIL_003', 'student@saveetha.com.evil.com'],
].forEach(([id, email]) => {
  runner.register(EMAIL, id, `Sign up with ${email} is refused`, async (page) => {
    await page.signUpWith({ name: 'Test Student', email, password: 'secret123' });
    await page.expectUniversityEmailHint();
  });
});

runner.register(EMAIL, 'TC_EMAIL_004', 'Sign in with student@gmail.com is refused', async (page) => {
  await page.open();
  await page.type('emailInput', 'student@gmail.com');
  await page.type('passwordInput', 'secret123');
  await page.click('submit');
  await page.expectUniversityEmailHint();
});

const LAYOUT = 'Screen sizes';
[
  ['TC_SIZE_001', 'small phone', 375, 667],
  ['TC_SIZE_002', 'tablet', 768, 1024],
  ['TC_SIZE_003', 'desktop', 1920, 1080],
].forEach(([id, label, width, height]) => {
  runner.register(LAYOUT, id, `Nothing is cut off on ${label} (${width}x${height})`, async (page, driver) => {
    // A Chrome window cannot get as narrow as a phone, so the screen size is emulated.
    await driver.sendDevToolsCommand('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    try {
      await page.open();
      const box = await driver.executeScript(`
        const rect = arguments[0].getBoundingClientRect();
        return { left: rect.left, right: rect.right, screen: window.innerWidth, page: document.documentElement.scrollWidth };
      `, await page.find('submit'));
      assert.equal(box.screen, width);
      assert.ok(box.page <= width, `page is ${box.page}px wide`);
      assert.ok(box.left >= 0 && box.right <= width, 'login button is cut off');
    } finally {
      await driver.sendDevToolsCommand('Emulation.clearDeviceMetricsOverride', {});
    }
  });
});

const KEYS = 'Keyboard';
runner.register(KEYS, 'TC_KEY_001', 'Tab moves from email to password', async (page, driver) => {
  await page.open();
  await page.type('emailInput', Key.TAB);
  assert.equal(await driver.switchTo().activeElement().getAttribute('type'), 'password');
});
runner.register(KEYS, 'TC_KEY_002', 'Enter sends the form', async (page) => {
  await page.open();
  await page.click('createAccountTab');
  await page.type('nameInput', 'Test Student');
  await page.type('emailInput', 'student@gmail.com');
  await page.type('passwordInput', `secret123${Key.ENTER}`);
  await page.expectUniversityEmailHint();
});

// ============================================================================
// STANDALONE / MOCHA COMPATIBILITY ENTRY POINT
// ============================================================================
if (require.main === module) {
  process.exitCode = 1; // stays failed if the run stops before the tests finish
  (async () => {
    try {
      Logger.info('Starting College Hub Selenium E2E Automation Run...');
      const results = await runner.runAll();
      process.exit(results.failed > 0 ? 1 : 0);
    } catch (fatalError) {
      console.error('Fatal execution error:', fatalError);
      process.exit(1);
    }
  })();
}

module.exports = {
  LoginPage,
  TestRunner,
  runner,
  CONFIG,
};

