Feature: A skip tag with no reason to keep it
  # qa-core-review-disable-next-line QCR-F002 # expect: QCR-X002
  @skip # expect: QCR-F002
  Scenario: The jacket
    Given I am on the shop
    When I log in as "problem_user"
    Then the badge shows 0
