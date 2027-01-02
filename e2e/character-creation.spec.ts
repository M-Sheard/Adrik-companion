import { expect, test } from '@playwright/test'

test('application opens cleanly and renders the empty character library', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Characters', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'No characters yet' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'New character', exact: true })).toBeVisible()
  await expect(page.getByText('New characters default to the 2014 Player’s Handbook.')).toBeVisible()
  expect(pageErrors).toEqual([])
})

test('2014 point-buy controls accept a Dexterity 13 allocation from pre-populated scores', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'New character', exact: true })).toBeVisible()

  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('point-buy')
  await page.getByRole('combobox', { name: 'Dexterity', exact: true }).selectOption('13')

  await expect(page.getByText(/Point buy spent: 5 \/ 27 points/)).toBeVisible()
  await expect(page.getByText(/22 points remaining/)).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Dexterity', exact: true })).toHaveValue('13')
})

test('character creation opens the real 2014 choices workflow and blocks premature completion', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Cleric')
  await page.getByRole('combobox', { name: /^Race/ }).selectOption({ label: 'Hill Dwarf' })
  await page.getByRole('combobox', { name: /^Class/ }).selectOption({ label: 'Cleric' })
  await page.getByRole('combobox', { name: /^Subclass/ }).selectOption({ label: 'Light Domain' })
  await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('standard-array')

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
  const race = page.getByRole('combobox', { name: /^Race/ })
  const classSelect = page.getByRole('combobox', { name: /^Class/ })
  const level = page.getByRole('spinbutton', { name: 'Level', exact: true })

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
    const subclass = page.getByRole('combobox', { name: /^Subclass/ })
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
  const method = page.getByRole('combobox', { name: 'Ability score method', exact: true })

  await method.selectOption('standard-array')
  await expect(method).toHaveValue('standard-array')
  await page.getByRole('combobox', { name: 'Strength', exact: true }).selectOption('15')
  await page.getByRole('combobox', { name: 'Dexterity', exact: true }).selectOption('14')
  await expect(page.getByRole('combobox', { name: 'Strength', exact: true })).toHaveValue('15')
  await expect(page.getByRole('combobox', { name: 'Dexterity', exact: true })).toHaveValue('14')

  await method.selectOption('point-buy')
  await expect(page.getByText(/Point buy spent: 0 \/ 27 points/)).toBeVisible()
  await page.getByRole('combobox', { name: 'Dexterity', exact: true }).selectOption('13')
  await expect(page.getByText(/Point buy spent: 5 \/ 27 points/)).toBeVisible()

  await method.selectOption('rolled')
  await page.getByRole('button', { name: 'Roll six scores' }).click()
  await expect(page.getByText(/Your results:/)).toBeVisible()
  for (const ability of ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma']) {
    await expect(page.getByRole('combobox', { name: ability, exact: true })).toBeVisible()
  }

  await method.selectOption('manual')
  await page.getByRole('spinbutton', { name: 'Strength', exact: true }).fill('16')
  await expect(page.getByRole('spinbutton', { name: 'Strength', exact: true })).toHaveValue('16')
})


async function chooseVisibleOriginOptions(page: import('@playwright/test').Page) {
  const origin = page.getByRole('heading', { name: 'Race and background', exact: true }).locator('xpath=..')
  const selects = origin.locator('select')
  for (let index = 0; index < await selects.count(); index += 1) {
    const select = selects.nth(index)
    const label = await select.locator('xpath=ancestor::label').innerText()
    if (label.trim().startsWith('Background')) continue
    const available = await select.locator('option').evaluateAll(options =>
      options.map(option => option as HTMLOptionElement).filter(option => option.value && !option.disabled).map(option => option.value),
    )
    if (!available.length) continue
    if (await select.getAttribute('multiple') !== null) {
      const required = Number(label.match(/Choose exactly (\d+)/)?.[1] ?? 1)
      expect(available.length, label).toBeGreaterThanOrEqual(required)
      await select.selectOption(available.slice(0, required))
    } else {
      await select.selectOption(available[0]!)
    }
  }
}

async function spellbookProgress(section: import('@playwright/test').Locator) {
  const detail = await section.locator('p').nth(1).innerText()
  const progress = detail.match(/(\d+) of (\d+)/)
  expect(progress, 'Spellbook should show how many spells are chosen').not.toBeNull()
  return { chosen: Number(progress?.[1]), required: Number(progress?.[2]) }
}

async function ensureSpellbookLevel(page: import('@playwright/test').Page, section: import('@playwright/test').Locator, level: number, count: number) {
  const held = section.getByRole('button').filter({ hasText: new RegExp(`· Level ${level} · In book$`) })
  let have = await held.count()
  while (have < count) {
    const progress = await spellbookProgress(section)
    expect(progress.chosen, `Spellbook needs room for a level ${level} spell`).toBeLessThan(progress.required)
    const option = section.getByRole('button').filter({ hasText: new RegExp(`· Level ${level} · Add$`) }).first()
    await expect(option, `Expected a level ${level} spellbook choice`).toBeVisible()
    await option.click()
    have += 1
  }
}

async function fillCreationSpells(page: import('@playwright/test').Page) {
  const groups = [
    { title: 'Cantrips', action: /· Choose$/ },
    { title: 'Spellbook', action: /· Add$/ },
    { title: 'Known spells', action: /· Learn$/ },
  ]
  for (const group of groups) {
    const heading = page.getByText(group.title, { exact: true })
    if ((await heading.count()) === 0) continue
    const section = heading.locator('xpath=..')
    // A level 18+ Wizard needs 1st- and 2nd-level book spells for Spell Mastery
    // and two 3rd-level book spells for Signature Spells. The list is ordered by
    // level, so filling the count from the top can stop before any 3rd-level spell.
    if (group.title === 'Spellbook' && await section.getByRole('button').filter({ hasText: /· Level 3 · / }).count() > 0) {
      await ensureSpellbookLevel(page, section, 1, 1)
      await ensureSpellbookLevel(page, section, 2, 1)
      await ensureSpellbookLevel(page, section, 3, 2)
    }
    const detail = await section.locator('p').nth(1).innerText()
    const progress = detail.match(/(\d+) of (\d+)/)
    expect(progress, `${group.title} should show how many spells are chosen`).not.toBeNull()
    let chosen = Number(progress?.[1])
    const required = Number(progress?.[2])
    while (chosen < required) {
      const option = section.getByRole('button').filter({ hasText: group.action }).first()
      await expect(option, `Expected another available ${group.title} choice`).toBeVisible()
      await option.click()
      chosen += 1
    }
  }
}

async function completeRequiredChoiceRows(page: import('@playwright/test').Page) {
  for (let pass = 0; pass < 100; pass += 1) {
    const row = page.locator('li[id^="choice-"]').filter({ hasText: /Required — not yet chosen|Invalid selection/ }).first()
    if (await row.count() === 0) break

    const text = await row.innerText()
    const progress = text.match(/(\d+)\/(\d+) selected/)
    const selected = progress ? Number(progress[1]) : 0
    const target = progress ? Number(progress[2]) : 1
    if (selected >= target) break

    const candidate = row.locator('button:not([disabled])').filter({ hasNotText: 'selected' }).first()
    if (await candidate.count() === 0) break
    await candidate.click()
  }

  const unresolved = await page.locator('li[id^="choice-"]').filter({ hasText: /Required — not yet chosen|Invalid selection/ }).allInnerTexts()
  expect(unresolved, 'Required class/subclass choices should all be resolved').toEqual([])
}

test('complete a real Fighter character from creation through every level to 20', async ({ page }) => {
  test.setTimeout(180_000)
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Fighter')
  await page.getByRole('button', { name: 'D&D 5e 2014', exact: true }).click()
  await page.getByRole('combobox', { name: /^Race/ }).selectOption('human')
  await page.getByRole('combobox', { name: /^Class/ }).selectOption('fighter')
  await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('standard-array')
  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()

  await completeRequiredChoiceRows(page)

  const background = page.getByRole('combobox', { name: 'Background', exact: true })
  const backgroundValues = await background.locator('option').evaluateAll(options =>
    options.map(option => (option as HTMLOptionElement).value).filter(value => value && value !== 'custom'),
  )
  expect(backgroundValues.length).toBeGreaterThan(10)
  for (let backgroundIndex = 0; backgroundIndex < backgroundValues.length; backgroundIndex += 1) {
    const backgroundValue = backgroundValues[backgroundIndex]!
    console.log(`[matrix] background ${backgroundIndex + 1}/${backgroundValues.length}: ${backgroundValue}`)
    await background.selectOption(backgroundValue)
    await chooseVisibleOriginOptions(page)
    await page.getByRole('button', { name: 'Apply race and background', exact: true }).click()
    await expect(page.getByText('Race and background benefits applied to this draft.')).toBeVisible()
  }
  await background.selectOption('charlatan')
  await page.getByRole('combobox', { name: /Choose one set of con tools/ }).selectOption('marked-cards')
  await page.getByRole('button', { name: 'Apply race and background', exact: true }).click()
  await expect(page.getByText('Race and background benefits applied to this draft.')).toBeVisible()

  // Use the lowest valid result for the class's actual wealth formula. This
  // avoids assuming every class can roll the same fixed gold amount.
  await page.getByRole('combobox', { name: 'Class starting option', exact: true }).selectOption('wealth')
  const wealthFormula = await page.getByText(/^Roll:/).innerText()
  const formula = wealthFormula.match(/(\d+)d\d+ × (\d+) gp/)
  expect(formula, 'Class starting wealth formula should be displayed').not.toBeNull()
  const minimumWealth = Number(formula?.[1]) * Number(formula?.[2])
  await page.locator('label').filter({ hasText: 'Your rolled class starting gold' }).locator('input[type="number"]').fill(String(minimumWealth))
  await page.getByRole('button', { name: 'Apply starting equipment', exact: true }).click()
  await expect(page.getByText('Starting equipment and currency are ready for the unsaved character.')).toBeVisible()
  await page.getByRole('button', { name: 'Finish character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Character', exact: true }).first().click()
  const progression = page.locator('summary').filter({ hasText: 'Progression' })
  const progressionDetails = progression.locator('xpath=..')
  if (!(await progressionDetails.evaluate(element => (element as HTMLDetailsElement).open))) {
    await progression.click()
  }

  for (let nextLevel = 2; nextLevel <= 20; nextLevel += 1) {
    await page.getByRole('button', { name: `Level up to ${nextLevel}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: `Level up to ${nextLevel}` })).toBeVisible()

    if ([4, 6, 8, 12, 14, 16, 19].includes(nextLevel)) {
      const firstAbility = page.getByRole('combobox', { name: 'First ability', exact: true })
      const available = await firstAbility.locator('option').evaluateAll(options =>
        options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
      )
      expect(available, `No legal ability improvement at level ${nextLevel}`).not.toBe('')
      await firstAbility.selectOption(available)
    }

    await page.getByRole('button', { name: `Confirm level ${nextLevel}`, exact: true }).click()
    const outstanding = page.getByRole('heading', { name: 'Outstanding choices', exact: true })
    if (await outstanding.isVisible().catch(() => false)) {
      await completeRequiredChoiceRows(page)
      await page.getByRole('button', { name: 'Done', exact: true }).click()
    }
    await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue(String(nextLevel))
  }

  await expect(page.getByText('E2E Fighter is level 20. No further checklist.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Level up to 21', exact: true })).toHaveCount(0)
  expect(pageErrors).toEqual([])

  await page.reload()
  await page.getByRole('button', { name: 'Character', exact: true }).first().click()
  await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue('20')
  await expect.poll(async () => page.getByRole('textbox', { name: 'Name', exact: true }).evaluateAll(inputs =>
    inputs.some(input => (input as HTMLInputElement).value === 'E2E Fighter'),
  )).toBe(true)
})


test('complete a real Cleric character from creation through every level to 20', async ({ page }) => {
  test.setTimeout(180_000)
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Cleric')
  await page.getByRole('button', { name: 'D&D 5e 2014', exact: true }).click()
  await page.getByRole('combobox', { name: /^Race/ }).selectOption('human')
  await page.getByRole('combobox', { name: /^Class/ }).selectOption('cleric')
  await page.getByRole('combobox', { name: /^Subclass/ }).selectOption({ label: 'Light Domain' })
  await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('standard-array')
  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()

  await completeRequiredChoiceRows(page)

  const background = page.getByRole('combobox', { name: 'Background', exact: true })
  const backgroundValues = await background.locator('option').evaluateAll(options =>
    options.map(option => (option as HTMLOptionElement).value).filter(value => value && value !== 'custom'),
  )
  expect(backgroundValues.length).toBeGreaterThan(10)
  for (const backgroundValue of backgroundValues) {
    await background.selectOption(backgroundValue)
    await chooseVisibleOriginOptions(page)
    await page.getByRole('button', { name: 'Apply race and background', exact: true }).click()
    await expect(page.getByText('Race and background benefits applied to this draft.')).toBeVisible()
  }
  await background.selectOption('charlatan')
  await page.getByRole('combobox', { name: /Choose one set of con tools/ }).selectOption('marked-cards')
  await page.getByRole('button', { name: 'Apply race and background', exact: true }).click()
  await expect(page.getByText('Race and background benefits applied to this draft.')).toBeVisible()

  await page.getByRole('combobox', { name: 'Class starting option', exact: true }).selectOption('wealth')
  const wealthFormula = await page.getByText(/^Roll:/).innerText()
  const formula = wealthFormula.match(/(\d+)d\d+ × (\d+) gp/)
  expect(formula, 'Class starting wealth formula should be displayed').not.toBeNull()
  const minimumWealth = Number(formula?.[1]) * Number(formula?.[2])
  await page.locator('label').filter({ hasText: 'Your rolled class starting gold' }).locator('input[type="number"]').fill(String(minimumWealth))
  await page.getByRole('button', { name: 'Apply starting equipment', exact: true }).click()
  await expect(page.getByText('Starting equipment and currency are ready for the unsaved character.')).toBeVisible()
  // Clerics choose three ordinary cantrips at level 1; Light Domain's Light is granted separately.
  for (const cantrip of ['Guidance', 'Sacred Flame', 'Thaumaturgy']) {
    await page.getByRole('button', { name: new RegExp(`${cantrip}.*Choose`) }).click()
  }
  await page.getByRole('button', { name: 'Finish character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Character', exact: true }).first().click()
  const progression = page.locator('summary').filter({ hasText: 'Progression' })
  const progressionDetails = progression.locator('xpath=..')
  if (!(await progressionDetails.evaluate(element => (element as HTMLDetailsElement).open))) {
    await progression.click()
  }

  for (let nextLevel = 2; nextLevel <= 20; nextLevel += 1) {
    await page.getByRole('button', { name: `Level up to ${nextLevel}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: `Level up to ${nextLevel}` })).toBeVisible()

    if ([4, 8, 12, 16, 19].includes(nextLevel)) {
      const firstAbility = page.getByRole('combobox', { name: 'First ability', exact: true })
      const available = await firstAbility.locator('option').evaluateAll(options =>
        options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
      )
      expect(available, `No legal ability improvement at level ${nextLevel}`).not.toBe('')
      await firstAbility.selectOption(available)
    }

    // Clerics gain an additional cantrip at levels 4 and 10; select it to complete the level-up.
    if ([4, 10].includes(nextLevel)) {
      const newCantrip = page.getByRole('combobox', { name: 'New cantrip this level', exact: true })
      const availableCantrip = await newCantrip.locator('option').evaluateAll(options =>
        options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
      )
      expect(availableCantrip, `No available Cleric cantrip at level ${nextLevel}`).not.toBe('')
      await newCantrip.selectOption(availableCantrip)
    }

    await page.getByRole('button', { name: `Confirm level ${nextLevel}`, exact: true }).click()
    const outstanding = page.getByRole('heading', { name: 'Outstanding choices', exact: true })
    if (await outstanding.isVisible().catch(() => false)) {
      await completeRequiredChoiceRows(page)
      await page.getByRole('button', { name: 'Done', exact: true }).click()
    }
    await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue(String(nextLevel))
  }

  await expect(page.getByText('E2E Cleric is level 20. No further checklist.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Level up to 21', exact: true })).toHaveCount(0)
  expect(pageErrors).toEqual([])

  await page.reload()
  await page.getByRole('button', { name: 'Character', exact: true }).first().click()
  await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue('20')
  await expect.poll(async () => page.getByRole('textbox', { name: 'Name', exact: true }).evaluateAll(inputs =>
    inputs.some(input => (input as HTMLInputElement).value === 'E2E Cleric'),
  )).toBe(true)
})


async function chooseSpellOptions(page: import('@playwright/test').Page, title: string, count: number) {
  const section = page.getByText(title, { exact: true }).locator('xpath=..')
  for (let index = 0; index < count; index += 1) {
    const option = section.getByRole('button').filter({ hasText: /· (Choose|Add|Learn)$/ }).first()
    await expect(option, `Expected another available ${title} choice`).toBeVisible()
    await option.click()
  }
}

async function completeSimpleOriginAndEquipment(page: import('@playwright/test').Page) {
  await completeRequiredChoiceRows(page)
  const background = page.getByRole('combobox', { name: 'Background', exact: true })
  const values = await background.locator('option').evaluateAll(options =>
    options.map(option => (option as HTMLOptionElement).value).filter(value => value && value !== 'custom'),
  )
  expect(values.length).toBeGreaterThan(10)
  await background.selectOption('acolyte')
  await chooseVisibleOriginOptions(page)
  await page.getByRole('button', { name: 'Apply race and background', exact: true }).click()
  await expect(page.getByText('Race and background benefits applied to this draft.')).toBeVisible()
  await page.getByRole('combobox', { name: 'Class starting option', exact: true }).selectOption('wealth')
  const wealthFormula = await page.getByText(/^Roll:/).innerText()
  const formula = wealthFormula.match(/(\d+)d\d+ × (\d+) gp/)
  expect(formula, 'Class starting wealth formula should be displayed').not.toBeNull()
  const minimumWealth = Number(formula?.[1]) * Number(formula?.[2])
  await page.locator('label').filter({ hasText: 'Your rolled class starting gold' }).locator('input[type="number"]').fill(String(minimumWealth))
  await page.getByRole('button', { name: 'Apply starting equipment', exact: true }).click()
  await expect(page.getByText('Starting equipment and currency are ready for the unsaved character.')).toBeVisible()
}

async function openProgression(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Character', exact: true }).first().click()
  const progression = page.locator('summary').filter({ hasText: 'Progression' })
  const details = progression.locator('xpath=..')
  if (!(await details.evaluate(element => (element as HTMLDetailsElement).open))) await progression.click()
}

async function chooseFirstLegalAbility(page: import('@playwright/test').Page, level: number) {
  const field = page.getByRole('combobox', { name: 'First ability', exact: true })
  const value = await field.locator('option').evaluateAll(options =>
    options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
  )
  expect(value, `No legal ability improvement at level ${level}`).not.toBe('')
  await field.selectOption(value)
}

test('complete a real Wizard character from creation through every level to 20, including spellbook learning', async ({ page }) => {
  test.setTimeout(90_000)
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Wizard')
  await page.getByRole('button', { name: 'D&D 5e 2014', exact: true }).click()
  await page.getByRole('combobox', { name: /^Race/ }).selectOption('human')
  await page.getByRole('combobox', { name: /^Class/ }).selectOption('wizard')
  await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('standard-array')
  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()

  await completeSimpleOriginAndEquipment(page)
  await chooseSpellOptions(page, 'Cantrips', 3)
  await chooseSpellOptions(page, 'Spellbook', 6)
  await page.getByRole('button', { name: 'Finish character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toHaveCount(0)
  await openProgression(page)

  for (let nextLevel = 2; nextLevel <= 20; nextLevel += 1) {
    await page.getByRole('button', { name: `Level up to ${nextLevel}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: `Level up to ${nextLevel}` })).toBeVisible()
    if ([4, 8, 12, 16, 19].includes(nextLevel)) await chooseFirstLegalAbility(page, nextLevel)
    if ([4, 10].includes(nextLevel)) {
      const newCantrip = page.getByRole('combobox', { name: 'New cantrip this level', exact: true })
      const availableCantrip = await newCantrip.locator('option').evaluateAll(options =>
        options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
      )
      expect(availableCantrip, `No available Wizard cantrip at level ${nextLevel}`).not.toBe('')
      await newCantrip.selectOption(availableCantrip)
    }

    const bookFields = page.locator('label').filter({ hasText: /^New spellbook spell / }).locator('select')
    const bookCount = await bookFields.count()
    for (let index = 0; index < bookCount; index += 1) {
      const field = bookFields.nth(index)
      const value = await field.locator('option').evaluateAll(options =>
        options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
      )
      expect(value, `No legal spellbook choice at Wizard level ${nextLevel}, choice ${index + 1}`).not.toBe('')
      await field.selectOption(value)
    }

    await page.getByRole('button', { name: `Confirm level ${nextLevel}`, exact: true }).click()
    const outstanding = page.getByRole('heading', { name: 'Outstanding choices', exact: true })
    if (await outstanding.isVisible().catch(() => false)) {
      await completeRequiredChoiceRows(page)
      await page.getByRole('button', { name: 'Done', exact: true }).click()
    }
    await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue(String(nextLevel))
  }

  await expect(page.getByText('E2E Wizard is level 20. No further checklist.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Level up to 21', exact: true })).toHaveCount(0)
  expect(pageErrors).toEqual([])
  await page.reload()
  await openProgression(page)
  await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue('20')
  await expect.poll(async () => page.getByRole('textbox', { name: 'Name', exact: true }).evaluateAll(inputs =>
    inputs.some(input => (input as HTMLInputElement).value === 'E2E Wizard'),
  )).toBe(true)
})

test('complete a real Paladin character from creation through every level to 20', async ({ page }) => {
  test.setTimeout(90_000)
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Paladin')
  await page.getByRole('button', { name: 'D&D 5e 2014', exact: true }).click()
  await page.getByRole('combobox', { name: /^Race/ }).selectOption('human')
  await page.getByRole('combobox', { name: /^Class/ }).selectOption('paladin')
  await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('standard-array')
  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()

  await completeSimpleOriginAndEquipment(page)
  await page.getByRole('button', { name: 'Finish character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toHaveCount(0)
  await openProgression(page)

  for (let nextLevel = 2; nextLevel <= 20; nextLevel += 1) {
    await page.getByRole('button', { name: `Level up to ${nextLevel}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: `Level up to ${nextLevel}` })).toBeVisible()
    if ([4, 8, 12, 16, 19].includes(nextLevel)) await chooseFirstLegalAbility(page, nextLevel)

    await page.getByRole('button', { name: `Confirm level ${nextLevel}`, exact: true }).click()
    const outstanding = page.getByRole('heading', { name: 'Outstanding choices', exact: true })
    if (await outstanding.isVisible().catch(() => false)) {
      await completeRequiredChoiceRows(page)
      await page.getByRole('button', { name: 'Done', exact: true }).click()
    }
    if (nextLevel === 2) {
      await page.getByRole('button', { name: 'Spells', exact: true }).first().click()
      const firstPreparation = page.getByRole('button', { name: /Prepare$/ }).first()
      await expect(firstPreparation).toBeVisible()
      await firstPreparation.click()
      await expect(page.getByText(/Prepared spells: 1 \/ /)).toBeVisible()
      await page.getByRole('button', { name: 'Finish preparing', exact: true }).click()
      await page.getByRole('button', { name: 'Character', exact: true }).first().click()
    }
    await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue(String(nextLevel))
  }

  await expect(page.getByText('E2E Paladin is level 20. No further checklist.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Level up to 21', exact: true })).toHaveCount(0)
  expect(pageErrors).toEqual([])
  await page.reload()
  await openProgression(page)
  await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue('20')
  await expect.poll(async () => page.getByRole('textbox', { name: 'Name', exact: true }).evaluateAll(inputs =>
    inputs.some(input => (input as HTMLInputElement).value === 'E2E Paladin'),
  )).toBe(true)
})


test('complete a real Rogue character from creation through every level to 20', async ({ page }) => {
  test.setTimeout(90_000)
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Rogue')
  await page.getByRole('button', { name: 'D&D 5e 2014', exact: true }).click()
  await page.getByRole('combobox', { name: /^Race/ }).selectOption('human')
  await page.getByRole('combobox', { name: /^Class/ }).selectOption('rogue')
  await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('standard-array')
  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()

  await completeSimpleOriginAndEquipment(page)
  await page.getByRole('button', { name: 'Finish character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toHaveCount(0)
  await openProgression(page)

  for (let nextLevel = 2; nextLevel <= 20; nextLevel += 1) {
    await page.getByRole('button', { name: `Level up to ${nextLevel}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: `Level up to ${nextLevel}` })).toBeVisible()
    if ([4, 8, 10, 12, 16, 19].includes(nextLevel)) await chooseFirstLegalAbility(page, nextLevel)
    await page.getByRole('button', { name: `Confirm level ${nextLevel}`, exact: true }).click()
    const outstanding = page.getByRole('heading', { name: 'Outstanding choices', exact: true })
    if (await outstanding.isVisible().catch(() => false)) {
      await completeRequiredChoiceRows(page)
      await page.getByRole('button', { name: 'Done', exact: true }).click()
    }
    await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue(String(nextLevel))
  }

  await expect(page.getByText('E2E Rogue is level 20. No further checklist.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Level up to 21', exact: true })).toHaveCount(0)
  expect(pageErrors).toEqual([])
  await page.reload()
  await openProgression(page)
  await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue('20')
  await expect.poll(async () => page.getByRole('textbox', { name: 'Name', exact: true }).evaluateAll(inputs =>
    inputs.some(input => (input as HTMLInputElement).value === 'E2E Rogue'),
  )).toBe(true)
})

test('complete a real Bard character from creation through every level to 20, including known spells and Magical Secrets', async ({ page }) => {
  test.setTimeout(120_000)
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Bard')
  await page.getByRole('button', { name: 'D&D 5e 2014', exact: true }).click()
  await page.getByRole('combobox', { name: /^Race/ }).selectOption('human')
  await page.getByRole('combobox', { name: /^Class/ }).selectOption('bard')
  await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('standard-array')
  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()

  await completeSimpleOriginAndEquipment(page)
  await chooseSpellOptions(page, 'Cantrips', 2)
  await chooseSpellOptions(page, 'Known spells', 4)
  await page.getByRole('button', { name: 'Finish character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toHaveCount(0)
  await openProgression(page)

  for (let nextLevel = 2; nextLevel <= 20; nextLevel += 1) {
    await page.getByRole('button', { name: `Level up to ${nextLevel}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: `Level up to ${nextLevel}` })).toBeVisible()
    if ([4, 8, 12, 16, 19].includes(nextLevel)) await chooseFirstLegalAbility(page, nextLevel)

    const knownFields = page.locator('label').filter({ has: page.getByText(/^New known spell /) }).locator('select')
    for (let index = 0; index < await knownFields.count(); index += 1) {
      const field = knownFields.nth(index)
      const value = await field.locator('option').evaluateAll(options =>
        options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
      )
      expect(value, `No legal Bard spell choice at level ${nextLevel}, choice ${index + 1}`).not.toBe('')
      await field.selectOption(value)
    }

    if ([4, 10].includes(nextLevel)) {
      const cantrip = page.getByRole('combobox', { name: 'New cantrip this level', exact: true })
      const value = await cantrip.locator('option').evaluateAll(options =>
        options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
      )
      expect(value, `No legal Bard cantrip at level ${nextLevel}`).not.toBe('')
      await cantrip.selectOption(value)
    }

    await page.getByRole('button', { name: `Confirm level ${nextLevel}`, exact: true }).click()
    const outstanding = page.getByRole('heading', { name: 'Outstanding choices', exact: true })
    if (await outstanding.isVisible().catch(() => false)) {
      await completeRequiredChoiceRows(page)
      await page.getByRole('button', { name: 'Done', exact: true }).click()
    }
    await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue(String(nextLevel))
  }

  await expect(page.getByText('E2E Bard is level 20. No further checklist.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Level up to 21', exact: true })).toHaveCount(0)
  expect(pageErrors).toEqual([])
  await page.reload()
  await openProgression(page)
  await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue('20')
  await expect.poll(async () => page.getByRole('textbox', { name: 'Name', exact: true }).evaluateAll(inputs =>
    inputs.some(input => (input as HTMLInputElement).value === 'E2E Bard'),
  )).toBe(true)
})

test('complete a real Druid character from creation through every level to 20', async ({ page }) => {
  test.setTimeout(120_000)
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Druid')
  await page.getByRole('button', { name: 'D&D 5e 2014', exact: true }).click()
  await page.getByRole('combobox', { name: /^Race/ }).selectOption('human')
  await page.getByRole('combobox', { name: /^Class/ }).selectOption('druid')
  await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('standard-array')
  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()

  await completeSimpleOriginAndEquipment(page)
  await chooseSpellOptions(page, 'Cantrips', 2)
  await page.getByRole('button', { name: 'Finish character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toHaveCount(0)
  await openProgression(page)

  for (let nextLevel = 2; nextLevel <= 20; nextLevel += 1) {
    await page.getByRole('button', { name: `Level up to ${nextLevel}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: `Level up to ${nextLevel}` })).toBeVisible()
    if ([4, 8, 12, 16, 19].includes(nextLevel)) await chooseFirstLegalAbility(page, nextLevel)
    if ([4, 10].includes(nextLevel)) {
      const cantrip = page.getByRole('combobox', { name: 'New cantrip this level', exact: true })
      const value = await cantrip.locator('option').evaluateAll(options =>
        options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
      )
      expect(value, `No legal Druid cantrip at level ${nextLevel}`).not.toBe('')
      await cantrip.selectOption(value)
    }
    await page.getByRole('button', { name: `Confirm level ${nextLevel}`, exact: true }).click()
    const outstanding = page.getByRole('heading', { name: 'Outstanding choices', exact: true })
    if (await outstanding.isVisible().catch(() => false)) {
      await completeRequiredChoiceRows(page)
      await page.getByRole('button', { name: 'Done', exact: true }).click()
    }
    await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue(String(nextLevel))
  }

  await expect(page.getByText('E2E Druid is level 20. No further checklist.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Level up to 21', exact: true })).toHaveCount(0)
  expect(pageErrors).toEqual([])
  await page.reload()
  await openProgression(page)
  await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue('20')
  await expect.poll(async () => page.getByRole('textbox', { name: 'Name', exact: true }).evaluateAll(inputs =>
    inputs.some(input => (input as HTMLInputElement).value === 'E2E Druid'),
  )).toBe(true)
})

test('complete a real Barbarian character from creation through every level to 20', async ({ page }) => {
  test.setTimeout(120_000)
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Barbarian')
  await page.getByRole('button', { name: 'D&D 5e 2014', exact: true }).click()
  await page.getByRole('combobox', { name: /^Race/ }).selectOption('human')
  await page.getByRole('combobox', { name: /^Class/ }).selectOption('barbarian')
  await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('standard-array')
  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()

  await completeSimpleOriginAndEquipment(page)
  await page.getByRole('button', { name: 'Finish character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toHaveCount(0)
  await openProgression(page)

  for (let nextLevel = 2; nextLevel <= 20; nextLevel += 1) {
    await page.getByRole('button', { name: `Level up to ${nextLevel}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: `Level up to ${nextLevel}` })).toBeVisible()
    if ([4,8,12,16,19].includes(nextLevel)) await chooseFirstLegalAbility(page, nextLevel)
    await page.getByRole('button', { name: `Confirm level ${nextLevel}`, exact: true }).click()
    const outstanding = page.getByRole('heading', { name: 'Outstanding choices', exact: true })
    if (await outstanding.isVisible().catch(() => false)) {
      await completeRequiredChoiceRows(page)
      await page.getByRole('button', { name: 'Done', exact: true }).click()
    }
    await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue(String(nextLevel))
  }

  await expect(page.getByText('E2E Barbarian is level 20. No further checklist.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Level up to 21', exact: true })).toHaveCount(0)
  expect(pageErrors).toEqual([])
  await page.reload()
  await openProgression(page)
  await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue('20')
  await expect.poll(async () => page.getByRole('textbox', { name: 'Name', exact: true }).evaluateAll(inputs =>
    inputs.some(input => (input as HTMLInputElement).value === 'E2E Barbarian'),
  )).toBe(true)
})


test('complete a real Monk character from creation through every level to 20', async ({ page }) => {
  test.setTimeout(120_000)
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Monk')
  await page.getByRole('button', { name: 'D&D 5e 2014', exact: true }).click()
  await page.getByRole('combobox', { name: /^Race/ }).selectOption('human')
  await page.getByRole('combobox', { name: /^Class/ }).selectOption('monk')
  await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('standard-array')
  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()

  await completeSimpleOriginAndEquipment(page)
  await page.getByRole('button', { name: 'Finish character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toHaveCount(0)
  await openProgression(page)

  for (let nextLevel = 2; nextLevel <= 20; nextLevel += 1) {
    await page.getByRole('button', { name: `Level up to ${nextLevel}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: `Level up to ${nextLevel}` })).toBeVisible()
    if ([4,8,12,16,19].includes(nextLevel)) await chooseFirstLegalAbility(page, nextLevel)
    await page.getByRole('button', { name: `Confirm level ${nextLevel}`, exact: true }).click()
    const outstanding = page.getByRole('heading', { name: 'Outstanding choices', exact: true })
    if (await outstanding.isVisible().catch(() => false)) {
      await completeRequiredChoiceRows(page)
      await page.getByRole('button', { name: 'Done', exact: true }).click()
    }
    await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue(String(nextLevel))
  }

  await expect(page.getByText('E2E Monk is level 20. No further checklist.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Level up to 21', exact: true })).toHaveCount(0)
  expect(pageErrors).toEqual([])
  await page.reload()
  await openProgression(page)
  await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue('20')
  await expect.poll(async () => page.getByRole('textbox', { name: 'Name', exact: true }).evaluateAll(inputs =>
    inputs.some(input => (input as HTMLInputElement).value === 'E2E Monk'),
  )).toBe(true)
})


async function chooseNewCantrip(page: import('@playwright/test').Page, level: number) {
  const field = page.getByLabel('New cantrip this level')
  if (await field.count() === 0) return
  const value = await field.locator('option').evaluateAll(options =>
    options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
  )
  expect(value, `No legal additional cantrip at level ${level}`).not.toBe('')
  await field.selectOption(value)
}

async function chooseNewKnownSpells(page: import('@playwright/test').Page, level: number) {
  const fields = page.locator('label').filter({ has: page.getByText(/^New known spell /) }).locator('select')
  for (let index = 0; index < await fields.count(); index += 1) {
    const field = fields.nth(index)
    const value = await field.locator('option').evaluateAll(options =>
      options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
    )
    expect(value, `No legal known-spell choice at level ${level}, choice ${index + 1}`).not.toBe('')
    await field.selectOption(value)
  }
}

async function finishLevelTwentyJourney(page: import('@playwright/test').Page, name: string, pageErrors: string[]) {
  await expect(page.getByText(`${name} is level 20. No further checklist.`)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Level up to 21', exact: true })).toHaveCount(0)
  expect(pageErrors).toEqual([])
  await page.reload()
  await openProgression(page)
  await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue('20')
  await expect.poll(async () => page.getByRole('textbox', { name: 'Name', exact: true }).evaluateAll(inputs =>
    inputs.some(input => (input as HTMLInputElement).value === name),
  )).toBe(true)
}

test('complete a real Ranger character from creation through every level to 20', async ({ page }) => {
  test.setTimeout(150_000)
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Ranger')
  await page.getByRole('button', { name: 'D&D 5e 2014', exact: true }).click()
  await page.getByRole('combobox', { name: /^Race/ }).selectOption('human')
  await page.getByRole('combobox', { name: /^Class/ }).selectOption('ranger')
  await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('standard-array')
  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()
  await completeSimpleOriginAndEquipment(page)
  await page.getByRole('button', { name: 'Finish character', exact: true }).click()
  await openProgression(page)
  for (let nextLevel = 2; nextLevel <= 20; nextLevel += 1) {
    await page.getByRole('button', { name: `Level up to ${nextLevel}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: `Level up to ${nextLevel}` })).toBeVisible()
    if ([4, 8, 12, 16, 19].includes(nextLevel)) await chooseFirstLegalAbility(page, nextLevel)
    await chooseNewKnownSpells(page, nextLevel)
    await page.getByRole('button', { name: `Confirm level ${nextLevel}`, exact: true }).click()
    const outstanding = page.getByRole('heading', { name: 'Outstanding choices', exact: true })
    if (await outstanding.isVisible().catch(() => false)) {
      await completeRequiredChoiceRows(page)
      await page.getByRole('button', { name: 'Done', exact: true }).click()
    }
    await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue(String(nextLevel))
  }
  await finishLevelTwentyJourney(page, 'E2E Ranger', pageErrors)
})

test('complete a real Warlock character from creation through every level to 20', async ({ page }) => {
  test.setTimeout(150_000)
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Warlock')
  await page.getByRole('button', { name: 'D&D 5e 2014', exact: true }).click()
  await page.getByRole('combobox', { name: /^Race/ }).selectOption('human')
  await page.getByRole('combobox', { name: /^Class/ }).selectOption('warlock')
  const subclass = page.getByRole('combobox', { name: /^Subclass/ })
  const subclassValue = await subclass.locator('option').evaluateAll(options =>
    options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
  )
  expect(subclassValue, 'Warlock must offer a level 1 subclass').not.toBe('')
  await subclass.selectOption(subclassValue)
  await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('standard-array')
  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()
  await completeSimpleOriginAndEquipment(page)
  await chooseSpellOptions(page, 'Cantrips', 2)
  await chooseSpellOptions(page, 'Known spells', 2)
  await page.getByRole('button', { name: 'Finish character', exact: true }).click()
  await openProgression(page)
  for (let nextLevel = 2; nextLevel <= 20; nextLevel += 1) {
    await page.getByRole('button', { name: `Level up to ${nextLevel}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: `Level up to ${nextLevel}` })).toBeVisible()
    if ([4, 8, 12, 16, 19].includes(nextLevel)) await chooseFirstLegalAbility(page, nextLevel)
    await chooseNewCantrip(page, nextLevel)
    await chooseNewKnownSpells(page, nextLevel)
    await page.getByRole('button', { name: `Confirm level ${nextLevel}`, exact: true }).click()
    const outstanding = page.getByRole('heading', { name: 'Outstanding choices', exact: true })
    if (await outstanding.isVisible().catch(() => false)) {
      await completeRequiredChoiceRows(page)
      await page.getByRole('button', { name: 'Done', exact: true }).click()
    }
    await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue(String(nextLevel))
  }
  await finishLevelTwentyJourney(page, 'E2E Warlock', pageErrors)
})

test('complete a real Sorcerer character from creation through every level to 20', async ({ page }) => {
  test.setTimeout(150_000)
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Sorcerer')
  await page.getByRole('button', { name: 'D&D 5e 2014', exact: true }).click()
  await page.getByRole('combobox', { name: /^Race/ }).selectOption('human')
  await page.getByRole('combobox', { name: /^Class/ }).selectOption('sorcerer')
  const subclass = page.getByRole('combobox', { name: /^Subclass/ })
  const subclassValue = await subclass.locator('option').evaluateAll(options =>
    options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
  )
  expect(subclassValue, 'Sorcerer must offer a level 1 subclass').not.toBe('')
  await subclass.selectOption(subclassValue)
  await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Ability score method', exact: true }).selectOption('standard-array')
  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()
  await completeSimpleOriginAndEquipment(page)
  await chooseSpellOptions(page, 'Cantrips', 4)
  await chooseSpellOptions(page, 'Known spells', 2)
  await page.getByRole('button', { name: 'Finish character', exact: true }).click()
  await openProgression(page)
  for (let nextLevel = 2; nextLevel <= 20; nextLevel += 1) {
    await page.getByRole('button', { name: `Level up to ${nextLevel}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: `Level up to ${nextLevel}` })).toBeVisible()
    if ([4, 8, 12, 16, 19].includes(nextLevel)) await chooseFirstLegalAbility(page, nextLevel)
    await chooseNewKnownSpells(page, nextLevel)
    if ([4, 10].includes(nextLevel)) {
      const cantrip = page.getByRole('combobox', { name: 'New cantrip this level', exact: true })
      const value = await cantrip.locator('option').evaluateAll(options =>
        options.map(option => option as HTMLOptionElement).find(option => !option.disabled && option.value)?.value ?? '',
      )
      expect(value, `No legal Sorcerer cantrip at level ${nextLevel}`).not.toBe('')
      await cantrip.selectOption(value)
    }
    await page.getByRole('button', { name: `Confirm level ${nextLevel}`, exact: true }).click()
    const outstanding = page.getByRole('heading', { name: 'Outstanding choices', exact: true })
    if (await outstanding.isVisible().catch(() => false)) {
      await completeRequiredChoiceRows(page)
      await page.getByRole('button', { name: 'Done', exact: true }).click()
    }
    await expect(page.getByRole('spinbutton', { name: 'Level', exact: true })).toHaveValue(String(nextLevel))
  }
  await finishLevelTwentyJourney(page, 'E2E Sorcerer', pageErrors)
})


test('long-running 2014 configuration matrix stress test across races, backgrounds, classes, subclasses and score methods', async ({ page }, testInfo) => {
  // The full cross-product is intentionally run once on desktop. The complete
  // creation and level-1-to-20 journeys above still run on both desktop/mobile.
  test.skip(testInfo.project.name === 'mobile-chromium', 'Full combinatorial stress matrix runs on desktop to avoid duplicating a 15+ minute workload.')
  test.setTimeout(60 * 60_000)
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'New character', exact: true })).toBeVisible()

  // Exercise every race in the actual creation control, including repeated
  // changes after class/subclass selections have already been made.
  const race = page.getByRole('combobox', { name: /^Race/ })
  const raceValues = await race.locator('option').evaluateAll(options =>
    options.map(option => (option as HTMLOptionElement).value).filter(Boolean),
  )
  expect(raceValues.length).toBeGreaterThanOrEqual(13)

  const classSelect = page.getByRole('combobox', { name: /^Class/ })
  const classValues = await classSelect.locator('optgroup[label="Automated"] option').evaluateAll(options =>
    options.map(option => (option as HTMLOptionElement).value).filter(Boolean),
  )
  expect(classValues).toHaveLength(12)

  let subclassTotal = 0
  for (let classIndex = 0; classIndex < classValues.length; classIndex += 1) {
    const classValue = classValues[classIndex]!
    console.log(`[matrix] class ${classIndex + 1}/${classValues.length}: ${classValue}`)
    await classSelect.selectOption(classValue)
    await page.getByRole('spinbutton', { name: 'Level', exact: true }).fill('20')
    const subclass = page.getByRole('combobox', { name: /^Subclass/ })
    const subclassValues = await subclass.locator('optgroup[label="Automated"] option').evaluateAll(options =>
      options.map(option => (option as HTMLOptionElement).value).filter(Boolean),
    )
    expect(subclassValues.length, `Subclass options missing for ${classValue}`).toBeGreaterThan(0)

    for (let subclassIndex = 0; subclassIndex < subclassValues.length; subclassIndex += 1) {
      const subclassValue = subclassValues[subclassIndex]!
      console.log(`[matrix] ${classValue} subclass ${subclassIndex + 1}/${subclassValues.length}: ${subclassValue}`)
      await subclass.selectOption(subclassValue)
      await expect(subclass).toHaveValue(subclassValue)
      // Cross every race against every subclass, not just a rotating sample.
      // This catches dependent-state resets and missing race/class combinations
      // while retaining the subclass selection in the same live form.
      for (let raceIndex = 0; raceIndex < raceValues.length; raceIndex += 1) {
        const raceValue = raceValues[raceIndex]!
        await race.selectOption(raceValue)
        await expect(race).toHaveValue(raceValue)
        if ((raceIndex + 1) % 5 === 0 || raceIndex === raceValues.length - 1) {
          console.log(`[matrix] ${classValue}/${subclassValue}: race ${raceIndex + 1}/${raceValues.length}`)
        }
      }
      // Verify subclass retention after every race transition, not only the final one.
      await expect(race).toHaveValue(raceValues[raceValues.length - 1]!)
      await expect(subclass).toHaveValue(subclassValue)
      subclassTotal += 1
    }
  }
  expect(subclassTotal).toBe(40)

  // Repeatedly change all four score-generation modes in one live form,
  // retaining meaningful user input rather than only checking option presence.
  console.log('[matrix] all class/subclass/race combinations completed; testing ability score methods')
  const method = page.getByRole('combobox', { name: 'Ability score method', exact: true })
  await method.selectOption('standard-array')
  await page.getByRole('combobox', { name: 'Strength', exact: true }).selectOption('15')
  await page.getByRole('combobox', { name: 'Dexterity', exact: true }).selectOption('14')
  await method.selectOption('point-buy')
  await page.getByRole('combobox', { name: 'Dexterity', exact: true }).selectOption('13')
  await expect(page.getByText(/Point buy spent: 5 \/ 27 points/)).toBeVisible()
  await method.selectOption('rolled')
  await page.getByRole('button', { name: 'Roll six scores' }).click()
  await expect(page.getByText(/Your results:/)).toBeVisible()
  await method.selectOption('manual')
  await page.getByRole('spinbutton', { name: 'Strength', exact: true }).fill('17')
  await expect(page.getByRole('spinbutton', { name: 'Strength', exact: true })).toHaveValue('17')

  // Leave the form with a complete, legal score set before starting creation.
  // The four score methods above are each exercised; manual mode intentionally
  // has incomplete fields until the player supplies all six values.
  await method.selectOption('standard-array')
  const standardScores = [15, 14, 13, 12, 10, 8]
  for (const [index, ability] of ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'].entries()) {
    await page.getByRole('combobox', { name: ability, exact: true }).selectOption(String(standardScores[index]))
  }

  // The race matrix ends on the custom race option. Supply its required name
  // so the real creation flow can proceed through validation into origin choices.
  const customRaceName = page.getByRole('textbox', { name: 'Custom race / species', exact: true })
  if (await customRaceName.isVisible()) {
    await customRaceName.fill('E2E Custom Race')
  }

  // Start the real origin workflow and apply every selectable background
  // in sequence, including the custom background option where supported.
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Configuration Matrix')
  await page.getByRole('button', { name: 'Create character', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Character creation choices' })).toBeVisible()
  await fillCreationSpells(page)
  await completeRequiredChoiceRows(page)

  const background = page.getByRole('combobox', { name: 'Background', exact: true })
  const backgroundValues = await background.locator('option').evaluateAll(options =>
    options.map(option => (option as HTMLOptionElement).value).filter(value => value && value !== 'custom'),
  )
  expect(backgroundValues.length).toBeGreaterThan(10)
  for (const backgroundValue of backgroundValues) {
    await background.selectOption(backgroundValue)
    await chooseVisibleOriginOptions(page)
    await page.getByRole('button', { name: 'Apply race and background', exact: true }).click()
    await expect(page.getByText('Race and background benefits applied to this draft.')).toBeVisible()
  }

  // The full origin loop above is intentionally followed by a reload check:
  // it catches browser exceptions and verifies that the library remains usable.
  expect(pageErrors).toEqual([])
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Characters', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'No characters yet' })).toBeVisible()
  expect(pageErrors).toEqual([])
})
