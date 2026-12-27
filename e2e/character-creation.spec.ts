import { expect, test } from '@playwright/test'

test('application opens cleanly and renders the empty character library', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'No characters yet' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'New character' })).toBeVisible()
  await expect(page.getByText('New characters default to the 2014 Player’s Handbook.')).toBeVisible()
  expect(pageErrors).toEqual([])
})

test('2014 point-buy controls accept a Dexterity 13 allocation from pre-populated scores', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'New character' })).toBeVisible()

  await page.getByLabel('Ability score method').selectOption('point-buy')
  await page.getByLabel('Dexterity', { exact: true }).selectOption('13')

  await expect(page.getByText(/Point buy spent: 5 \/ 27 points/)).toBeVisible()
  await expect(page.getByText(/22 points remaining/)).toBeVisible()
  await expect(page.getByLabel('Dexterity', { exact: true })).toHaveValue('13')
})

test('character creation opens the real 2014 choices workflow and blocks premature completion', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await page.getByLabel('Name', { exact: true }).fill('E2E Cleric')
  await page.getByLabel('Race', { exact: true }).selectOption({ label: 'Hill Dwarf' })
  await page.getByLabel('Class', { exact: true }).selectOption({ label: 'Cleric' })
  await page.getByLabel('Subclass', { exact: true }).selectOption({ label: 'Light Domain' })
  await page.getByLabel('Level', { exact: true }).fill('1')
  await page.getByLabel('Ability score method').selectOption('standard-array')

  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()
  await expect(page.getByText(/E2E Cleric still has required choices at level 1/)).toBeVisible()

  await page.getByRole('button', { name: 'Finish character', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Apply the starting equipment and currency choices')
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()
  expect(pageErrors).toEqual([])
})

test('all 2014 class, subclass and race choices are reachable in the real creation form', async ({ page }) => {
  await page.goto('/')
  const race = page.getByLabel('Race', { exact: true })
  const classSelect = page.getByLabel('Class', { exact: true })
  const level = page.getByLabel('Level', { exact: true })

  const raceValues = await race.locator('option').evaluateAll(options =>
    options.map(option => (option as HTMLOptionElement).value).filter(Boolean),
  )
  expect(raceValues.length).toBeGreaterThanOrEqual(13)
  for (const value of raceValues) {
    await race.selectOption(value)
    await expect(race).toHaveValue(value)
  }

  const classValues = await classSelect.locator('optgroup[label="Automated"] option').evaluateAll(options =>
    options.map(option => (option as HTMLOptionElement).value),
  )
  expect(classValues).toHaveLength(12)

  let subclassCount = 0
  for (const classValue of classValues) {
    await classSelect.selectOption(classValue)
    await level.fill('20')
    const subclass = page.getByLabel('Subclass', { exact: true })
    const subclassValues = await subclass.locator('optgroup[label="Automated"] option').evaluateAll(options =>
      options.map(option => (option as HTMLOptionElement).value),
    )
    expect(subclassValues.length, `No automated subclass options for ${classValue}`).toBeGreaterThan(0)
    subclassCount += subclassValues.length
    for (const subclassValue of subclassValues) {
      await subclass.selectOption(subclassValue)
      await expect(subclass).toHaveValue(subclassValue)
    }
  }
  expect(subclassCount).toBe(40)
})

test('all four ability-score methods are available and retain valid user input', async ({ page }) => {
  await page.goto('/')
  const method = page.getByLabel('Ability score method', { exact: true })

  await method.selectOption('standard-array')
  await expect(method).toHaveValue('standard-array')
  await page.getByLabel('Strength', { exact: true }).selectOption('15')
  await page.getByLabel('Dexterity', { exact: true }).selectOption('14')
  await expect(page.getByLabel('Strength', { exact: true })).toHaveValue('15')
  await expect(page.getByLabel('Dexterity', { exact: true })).toHaveValue('14')

  await method.selectOption('point-buy')
  await expect(page.getByText(/Point buy spent: 0 \/ 27 points/)).toBeVisible()
  await page.getByLabel('Dexterity', { exact: true }).selectOption('13')
  await expect(page.getByText(/Point buy spent: 5 \/ 27 points/)).toBeVisible()

  await method.selectOption('rolled')
  await page.getByRole('button', { name: 'Roll six scores' }).click()
  await expect(page.getByText(/Your results:/)).toBeVisible()
  for (const ability of ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma']) {
    await expect(page.getByLabel(ability, { exact: true })).toBeVisible()
  }

  await method.selectOption('manual')
  await page.getByLabel('Strength', { exact: true }).fill('16')
  await expect(page.getByLabel('Strength', { exact: true })).toHaveValue('16')
})
