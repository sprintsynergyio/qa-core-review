Feature: Suppression with a reason
  Scenario: The bike light
    Given I am on the shop
    When I log in as "standard_user"
    # qa-core-review-disable-next-line QCR-G001 -- the gift card steps live in the payments repository
    And I add the bike light
    Then the badge shows 1
