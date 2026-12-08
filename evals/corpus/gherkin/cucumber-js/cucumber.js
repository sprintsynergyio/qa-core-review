module.exports = {
  default: {
    requireModule: ['ts-node/register'],
    require: ['features/support/**/*.ts', 'features/step_definitions/**/*.ts'],
    format: ['progress', 'html:reports/cucumber.html'],
    tags: 'not @wip and not @skip',
  },
};
