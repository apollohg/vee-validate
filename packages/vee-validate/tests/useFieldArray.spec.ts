import { useForm, useFieldArray, FieldEntry, FormContext, FieldArrayContext, useField } from '@/vee-validate';
import { defineComponent, nextTick, onMounted, ref, Ref, watch } from 'vue';
import * as z from 'zod';
import * as yup from 'yup';
import { mountWithHoc, flushPromises, setValue } from './helpers';

test('can update a field entry model directly', async () => {
  mountWithHoc({
    setup() {
      useForm({
        initialValues: {
          users: ['1'],
        },
      });

      const { fields } = useFieldArray('users');
      onMounted(() => {
        const item = fields.value[0];
        item.value = 'test';
      });

      return {
        fields,
      };
    },
    template: `
      <p>{{ fields[0].value }}</p>
    `,
  });

  await flushPromises();
  expect(document.querySelector('p')?.innerHTML).toBe('test');
});

test('can update a field entry deep model directly and validate it', async () => {
  let fields!: Ref<FieldEntry<{ name: string }>[]>;
  mountWithHoc({
    setup() {
      const { errors } = useForm({
        validateOnMount: true,
        validationSchema: z.object({
          users: z.array(
            z.object({
              name: z.string().min(1),
            }),
          ),
        }),
        initialValues: {
          users: [{ name: '' }],
        },
      });

      fields = useFieldArray<{ name: string }>('users').fields;

      return {
        fields,
        errors,
      };
    },
    template: `
      <p>{{ fields[0].value.name }}</p>
      <span>{{ errors }}</span>
    `,
  });

  await flushPromises();
  expect(document.querySelector('p')?.innerHTML).toBe('');
  expect(document.querySelector('span')?.innerHTML).toBeTruthy();

  const item = fields.value[0];
  item.value.name = 'test';

  await flushPromises();
  expect(document.querySelector('p')?.innerHTML).toBe('test');
  expect(document.querySelector('span')?.innerHTML).toBe('{}');
});

test('warns when updating a no-longer existing item', async () => {
  const spy = vi.spyOn(console, 'warn').mockImplementation(() => {
    // NOOP
  });
  mountWithHoc({
    setup() {
      useForm({
        initialValues: {
          users: ['1'],
        },
      });

      const { remove, fields } = useFieldArray('users');
      onMounted(async () => {
        const item = fields.value[0];
        remove(0);
        await nextTick();
        item.value = 'test';
      });
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();

  expect(spy).toHaveBeenCalled();
  spy.mockRestore();
});

test('warns when no form context is present', async () => {
  const spy = vi.spyOn(console, 'warn').mockImplementation(() => {
    // NOOP
  });
  mountWithHoc({
    setup() {
      const { push } = useFieldArray('users');
      push('');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();

  expect(spy).toHaveBeenCalled();
  spy.mockRestore();
});

test('duplicate calls yields the same instance', async () => {
  let removeFn!: (idx: number) => void;
  mountWithHoc({
    setup() {
      useForm({
        initialValues: {
          users: ['one'],
        },
      });

      const { fields, push } = useFieldArray('users');
      const { fields: fields2, remove } = useFieldArray('users');

      removeFn = remove;

      onMounted(() => {
        push('two');
      });

      return {
        fields,
        fields2,
      };
    },
    template: `
      <p id="arr1">{{ fields.map(f => f.value).join(', ') }}</p>
      <p id="arr2">{{ fields2.map(f => f.value).join(', ') }}</p>
    `,
  });

  await flushPromises();
  expect(document.querySelector('#arr1')?.innerHTML).toBe('one, two');
  expect(document.querySelector('#arr2')?.innerHTML).toBe('one, two');
  removeFn(0);
  await flushPromises();
  expect(document.querySelector('#arr1')?.innerHTML).toBe('two');
  expect(document.querySelector('#arr2')?.innerHTML).toBe('two');
});

// #4096
test('array push should trigger a silent validation', async () => {
  let form!: FormContext;
  let arr!: FieldArrayContext;
  mountWithHoc({
    setup() {
      form = useForm<any>({
        initialValues: {
          users: ['one'],
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();
  expect(form.meta.value.valid).toBe(true);
  arr.push('');
  await flushPromises();
  expect(form.meta.value.valid).toBe(false);
});

test('array push noop when path is not an array', async () => {
  let arr!: FieldArrayContext;
  mountWithHoc({
    setup() {
      useForm<any>({
        initialValues: {
          users: 'test',
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
  arr.push('');
  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
});

// #4096
test('array prepend should trigger a silent validation', async () => {
  let form!: FormContext;
  let arr!: FieldArrayContext;
  mountWithHoc({
    setup() {
      form = useForm<any>({
        initialValues: {
          users: ['one'],
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();
  expect(form.meta.value.valid).toBe(true);
  arr.prepend('');
  await flushPromises();
  expect(form.meta.value.valid).toBe(false);
});

test('array prepend noop when path is not an array', async () => {
  let arr!: FieldArrayContext;
  mountWithHoc({
    setup() {
      useForm<any>({
        initialValues: {
          users: 'test',
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
  arr.prepend('');
  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
});

// #4096
test('array insert should trigger a silent validation', async () => {
  let form!: FormContext;
  let arr!: FieldArrayContext;
  mountWithHoc({
    setup() {
      form = useForm<any>({
        initialValues: {
          users: ['one', 'two'],
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();
  expect(form.meta.value.valid).toBe(true);
  arr.insert(1, '');
  await flushPromises();
  expect(form.meta.value.valid).toBe(false);
});

test('array insert noop when path is not an array', async () => {
  let arr!: FieldArrayContext;
  mountWithHoc({
    setup() {
      useForm<any>({
        initialValues: {
          users: 'test',
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
  arr.insert(0, '');
  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
});

test('array move noop when path is not an array', async () => {
  let arr!: FieldArrayContext;
  mountWithHoc({
    setup() {
      useForm<any>({
        initialValues: {
          users: 'test',
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
  arr.move(0, 1);
  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
});

test('array swap noop when path is not an array', async () => {
  let arr!: FieldArrayContext;
  mountWithHoc({
    setup() {
      useForm<any>({
        initialValues: {
          users: 'test',
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
  arr.swap(0, 1);
  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
});

test('array remove noop when path is not an array', async () => {
  let arr!: FieldArrayContext;
  mountWithHoc({
    setup() {
      useForm<any>({
        initialValues: {
          users: 'test',
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
  arr.remove(0);
  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
});

test('array update noop when path is not an array', async () => {
  let arr!: FieldArrayContext;
  mountWithHoc({
    setup() {
      useForm<any>({
        initialValues: {
          users: 'test',
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
  arr.update(0, '');
  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
});

test('array push initializes the array if undefined', async () => {
  let arr!: FieldArrayContext;
  mountWithHoc({
    setup() {
      useForm<any>({
        initialValues: {
          users: undefined,
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
  arr.push('');
  await flushPromises();
  expect(arr.fields.value).toHaveLength(1);
});

test('array prepend initializes the array if undefined', async () => {
  let arr!: FieldArrayContext;
  mountWithHoc({
    setup() {
      useForm<any>({
        initialValues: {
          users: undefined,
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
  arr.prepend('');
  await flushPromises();
  expect(arr.fields.value).toHaveLength(1);
});

test('array move initializes the array if undefined', async () => {
  let arr!: FieldArrayContext;
  mountWithHoc({
    setup() {
      useForm<any>({
        initialValues: {
          users: undefined,
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');
    },
    template: `
      <div></div>
    `,
  });

  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
  arr.move(0, 0);
  await flushPromises();
  expect(arr.fields.value).toHaveLength(0);
});

// #4557
test('errors are available to the newly inserted items', async () => {
  let arr!: FieldArrayContext;
  const InputText = defineComponent({
    props: {
      name: {
        type: String,
        required: true,
      },
    },
    setup(props) {
      const { value, errorMessage } = useField(() => props.name);

      return {
        value,
        errorMessage,
      };
    },
    template: '<input v-model="value" /> <span>{{errorMessage}}</span>',
  });

  mountWithHoc({
    components: { InputText },
    setup() {
      useForm<any>({
        initialValues: {
          users: ['one', 'three'],
        },
        validationSchema: z.object({
          users: z.array(z.string().min(1)),
        }),
      });

      arr = useFieldArray('users');

      return {
        fields: arr.fields,
      };
    },
    template: `
      <div>
        <InputText v-for="(field, idx) in fields" :key="field.key" :name="'users[' + idx + ']'"  />
      </div>
    `,
  });
  const inputAt = (idx: number) => (document.querySelectorAll('input') || [])[idx] as HTMLInputElement;
  const spanAt = (idx: number) => (document.querySelectorAll('span') || [])[idx] as HTMLSpanElement;
  await flushPromises();
  expect(arr.fields.value).toHaveLength(2);
  arr.insert(1, '');
  await flushPromises();
  expect(arr.fields.value).toHaveLength(3);
  setValue(inputAt(1), '');
  await flushPromises();
  expect(spanAt(1).textContent).toBeTruthy();
});

describe('field array whose path changes', () => {
  type Item = { label: string };
  type Section = { label: string; items: Item[] };

  const initialSections = (): Section[] => [
    { label: 'Alpha', items: [{ label: 'A1' }] },
    { label: 'Beta', items: [] },
    { label: 'Gamma', items: [{ label: 'G1' }, { label: 'G2' }] },
  ];

  const renderedItems = () => Array.from(document.querySelectorAll('.item')).map(el => el.textContent);

  test('entries read the new path as soon as the path changes', async () => {
    const arrayPath = ref('sections[1].items');
    let arr!: FieldArrayContext<Item>;
    mountWithHoc({
      setup() {
        useForm<{ sections: Section[] }>({ initialValues: { sections: initialSections() } });
        arr = useFieldArray<Item>(arrayPath);

        return { fields: arr.fields };
      },
      template: `
        <div>
          <span v-for="field in fields" :key="field.key" class="item">{{ field.value.label }}</span>
        </div>
      `,
    });

    await flushPromises();
    arr.push({ label: 'new' });
    await flushPromises();
    expect(renderedItems()).toEqual(['new']);

    arrayPath.value = 'sections[2].items';
    expect(arr.fields.value.map(f => f.value)).toEqual([{ label: 'G1' }, { label: 'G2' }]);
    await flushPromises();
    expect(renderedItems()).toEqual(['G1', 'G2']);

    arrayPath.value = 'sections[0].items';
    expect(arr.fields.value.map(f => f.value)).toEqual([{ label: 'A1' }]);
    await flushPromises();
    expect(renderedItems()).toEqual(['A1']);
  });

  test('keeps nested rows mounted when the parent array reorders', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {
      // NOOP
    });
    const mountedRows: string[] = [];
    const ItemRow = defineComponent({
      props: {
        label: {
          type: String,
          required: true,
        },
      },
      setup(props) {
        onMounted(() => mountedRows.push(props.label));
      },
      template: `<span class="item">{{ label }}</span>`,
    });

    const SectionItems = defineComponent({
      components: { ItemRow },
      props: {
        index: {
          type: Number,
          required: true,
        },
      },
      setup(props) {
        const { fields, push } = useFieldArray<Item>(() => `sections[${props.index}].items`);

        return { fields, push };
      },
      template: `
        <div>
          <ItemRow v-for="field in fields" :key="field.key" :label="field.value.label" />
          <button :id="'add-' + index" @click="push({ label: 'new' })">Add</button>
        </div>
      `,
    });

    let form!: FormContext<{ sections: Section[] }>;
    let sections!: FieldArrayContext<Section>;
    mountWithHoc({
      components: { SectionItems },
      setup() {
        form = useForm<{ sections: Section[] }>({ initialValues: { sections: initialSections() } });
        sections = useFieldArray<Section>('sections');

        return { fields: sections.fields };
      },
      template: `
        <div>
          <SectionItems v-for="(field, idx) in fields" :key="field.key" :index="idx" />
        </div>
      `,
    });

    await flushPromises();
    (document.querySelector('#add-0') as HTMLButtonElement).click();
    await flushPromises();
    expect(renderedItems()).toEqual(['A1', 'new', 'G1', 'G2']);
    expect(mountedRows).toEqual(['A1', 'G1', 'G2', 'new']);

    sections.move(0, 1);
    await flushPromises();

    expect(form.values.sections).toEqual([
      { label: 'Beta', items: [] },
      { label: 'Alpha', items: [{ label: 'A1' }, { label: 'new' }] },
      { label: 'Gamma', items: [{ label: 'G1' }, { label: 'G2' }] },
    ]);
    expect(renderedItems()).toEqual(['A1', 'new', 'G1', 'G2']);
    expect(mountedRows).toEqual(['A1', 'G1', 'G2', 'new']);
    expect(warnSpy.mock.calls).toEqual([]);
    warnSpy.mockRestore();
  });
});

describe('field array rows without fields of their own', () => {
  const REQUIRED_MESSAGE = 'Name is required';

  type Row = { name: string };

  function mountRows(initialRows: Row[]) {
    const mounted = {} as { form: FormContext<{ rows?: Row[] }>; arr: FieldArrayContext<Row> };
    mountWithHoc({
      setup() {
        mounted.form = useForm({
          validationSchema: yup.object({
            rows: yup.array(yup.object({ name: yup.string().required(REQUIRED_MESSAGE) })),
          }),
          initialValues: { rows: initialRows },
        });
        mounted.arr = useFieldArray<Row>('rows');

        return { fields: mounted.arr.fields };
      },
      template: `
        <div>
          <input v-for="field in fields" :key="field.key" v-model="field.value.name" />
        </div>
      `,
    });

    const snapshot = () => ({ errors: { ...mounted.form.errors.value }, valid: mounted.form.meta.value.valid });

    const validate = async () => {
      const pending = mounted.form.validate();
      await flushPromises();

      return pending;
    };

    return { ...mounted, snapshot, validate };
  }

  test('keeps a schema error on a row value that no field renders', async () => {
    const { arr, validate } = mountRows([{ name: 'Kept' }, { name: '' }]);
    await flushPromises();
    const firstAttempt = await validate();
    const afterValidate = { valid: firstAttempt.valid, errors: { ...firstAttempt.errors } };

    arr.update(1, { name: 'Fixed' });
    await flushPromises();
    const secondAttempt = await validate();

    expect({ afterValidate, afterFix: { valid: secondAttempt.valid, errors: { ...secondAttempt.errors } } }).toEqual({
      afterValidate: { valid: false, errors: { 'rows[1].name': REQUIRED_MESSAGE } },
      afterFix: { valid: true, errors: {} },
    });
  });

  test('hides row errors until the form is validated, while the form stays invalid', async () => {
    const { arr, snapshot, validate } = mountRows([{ name: '' }]);
    await flushPromises();
    const afterMount = snapshot();

    arr.push({ name: '' });
    await flushPromises();
    const afterPush = snapshot();

    arr.update(0, { name: 'Typed' });
    await flushPromises();
    const afterEditingAnotherRow = snapshot();

    await validate();
    const afterValidate = snapshot();

    arr.update(1, { name: 'Fixed' });
    await flushPromises();
    const afterFix = snapshot();

    expect({ afterMount, afterPush, afterEditingAnotherRow, afterValidate, afterFix }).toEqual({
      afterMount: { errors: {}, valid: false },
      afterPush: { errors: {}, valid: false },
      afterEditingAnotherRow: { errors: {}, valid: false },
      afterValidate: { errors: { 'rows[1].name': REQUIRED_MESSAGE }, valid: false },
      afterFix: { errors: {}, valid: true },
    });
  });

  test('hides the errors of a row added after a failed validation until the next one', async () => {
    const { arr, snapshot, validate } = mountRows([{ name: '' }]);
    await flushPromises();
    await validate();
    const afterValidate = snapshot();

    arr.push({ name: '' });
    await flushPromises();
    const afterPush = snapshot();

    await validate();
    const afterRevalidate = snapshot();

    expect({ afterValidate, afterPush, afterRevalidate }).toEqual({
      afterValidate: { errors: { 'rows[0].name': REQUIRED_MESSAGE }, valid: false },
      afterPush: { errors: { 'rows[0].name': REQUIRED_MESSAGE }, valid: false },
      afterRevalidate: { errors: { 'rows[0].name': REQUIRED_MESSAGE, 'rows[1].name': REQUIRED_MESSAGE }, valid: false },
    });
  });

  test('moves a shown row error with the row when an earlier row is removed', async () => {
    const { arr, snapshot, validate } = mountRows([{ name: 'Kept' }, { name: '' }]);
    await flushPromises();
    await validate();
    const afterValidate = snapshot();

    arr.remove(0);
    await flushPromises();
    const afterRemove = snapshot();

    expect({ afterValidate, afterRemove }).toEqual({
      afterValidate: { errors: { 'rows[1].name': REQUIRED_MESSAGE }, valid: false },
      afterRemove: { errors: { 'rows[0].name': REQUIRED_MESSAGE }, valid: false },
    });
  });

  test('shows the error of a row that passed validation once it is made invalid', async () => {
    const { arr, snapshot, validate } = mountRows([{ name: 'Kept' }, { name: '' }]);
    await flushPromises();
    await validate();
    const afterValidate = snapshot();

    arr.update(0, { name: '' });
    await flushPromises();
    const afterClearingTheValidRow = snapshot();

    expect({ afterValidate, afterClearingTheValidRow }).toEqual({
      afterValidate: { errors: { 'rows[1].name': REQUIRED_MESSAGE }, valid: false },
      afterClearingTheValidRow: {
        errors: { 'rows[0].name': REQUIRED_MESSAGE, 'rows[1].name': REQUIRED_MESSAGE },
        valid: false,
      },
    });
  });

  test('swaps shown row errors with their rows and keeps a row added later quiet', async () => {
    const { arr, snapshot, validate } = mountRows([{ name: 'Kept' }, { name: '' }]);
    await flushPromises();
    await validate();

    arr.swap(0, 1);
    await flushPromises();
    const afterSwap = snapshot();

    arr.remove(0);
    arr.push({ name: '' });
    await flushPromises();
    const afterReplacingTheInvalidRow = snapshot();

    expect({ afterSwap, afterReplacingTheInvalidRow }).toEqual({
      afterSwap: { errors: { 'rows[0].name': REQUIRED_MESSAGE }, valid: false },
      afterReplacingTheInvalidRow: { errors: {}, valid: false },
    });
  });

  test('shows the error of the row that is edited and no other', async () => {
    const { arr, snapshot } = mountRows([{ name: 'Kept' }, { name: 'Kept' }]);
    await flushPromises();

    arr.push({ name: '' });
    arr.update(1, { name: '' });
    await flushPromises();

    expect(snapshot()).toEqual({ errors: { 'rows[1].name': REQUIRED_MESSAGE }, valid: false });
  });

  test('shows a rule on the whole array once a field inside it is validated', async () => {
    const AT_LEAST_ONE_MESSAGE = 'Name at least one row';
    let form!: FormContext<{ rows?: Row[] }>;
    const RowName = defineComponent({
      props: { name: { type: String, required: true } },
      setup(props) {
        const { value } = useField<string>(() => props.name);

        return { value };
      },
      template: '<input v-model="value" />',
    });

    mountWithHoc({
      components: { RowName },
      setup() {
        form = useForm({
          validationSchema: yup.object({
            rows: yup
              .array(yup.object({ name: yup.string().defined() }))
              .test('named', AT_LEAST_ONE_MESSAGE, rows => !!rows?.some(row => row.name)),
          }),
          initialValues: { rows: [{ name: '' }, { name: '' }] },
        });

        return { rows: form.values.rows };
      },
      template: `<div><RowName v-for="(row, idx) in rows" :key="idx" :name="'rows[' + idx + '].name'" /></div>`,
    });

    await flushPromises();
    const afterMount = { errors: { ...form.errors.value }, valid: form.meta.value.valid };

    setValue(document.querySelector('input') as HTMLInputElement, '');
    await flushPromises();
    const afterLeavingARowBlank = { errors: { ...form.errors.value }, valid: form.meta.value.valid };

    expect({ afterMount, afterLeavingARowBlank }).toEqual({
      afterMount: { errors: {}, valid: false },
      afterLeavingARowBlank: { errors: { rows: AT_LEAST_ONE_MESSAGE }, valid: false },
    });
  });

  test('shows only the row error that validateField asks for', async () => {
    const { form, snapshot } = mountRows([{ name: '' }, { name: '' }]);
    await flushPromises();

    const pending = form.validateField('rows[1].name');
    await flushPromises();
    const result = await pending;

    expect({ result, state: snapshot() }).toEqual({
      result: { errors: [REQUIRED_MESSAGE], valid: false },
      state: { errors: { 'rows[1].name': REQUIRED_MESSAGE }, valid: false },
    });
  });

  test('hides row errors again after the form is reset', async () => {
    const { form, snapshot, validate } = mountRows([{ name: '' }]);
    await flushPromises();
    await validate();
    const afterValidate = snapshot();

    form.resetForm();
    await flushPromises();
    const afterReset = snapshot();

    expect({ afterValidate, afterReset }).toEqual({
      afterValidate: { errors: { 'rows[0].name': REQUIRED_MESSAGE }, valid: false },
      afterReset: { errors: {}, valid: false },
    });
  });
});

describe('resetting a form whose array is shorter than the rows it has had', () => {
  async function mountRows(count: number) {
    let form!: FormContext<any>;
    let arr!: FieldArrayContext;
    const seen: (string | undefined)[][] = [];

    mountWithHoc({
      setup() {
        form = useForm({ initialValues: { rows: [{ name: 'initial' }] } });
        arr = useFieldArray('rows');
        // Reads every row as soon as one changes, as a computed total watched with `flush: 'sync'` does.
        watch(
          () => Array.from(form.values.rows as { name?: string }[], row => row?.name),
          names => seen.push(names),
          { flush: 'sync' },
        );

        return {};
      },
      template: '<div></div>',
    });

    await flushPromises();
    form.setValues({ rows: Array.from({ length: count }, (_, i) => ({ name: `row ${i}` })) }, false);
    // Fields bound by index, which no component unmounts once their row is gone.
    Array.from({ length: count }, (_, i) => form.defineField(`rows[${i}].name`));
    await flushPromises();

    return { form, arr, seen };
  }

  test.each([
    ['the middle', [1, 1, 1, 1]],
    ['the start', [0, 0, 0, 0]],
    ['the end', [4, 3, 2, 1]],
  ])('shows no row the array does not have after rows are removed from %s', async (_, removals) => {
    const { form, arr, seen } = await mountRows(5);

    for (const idx of removals) {
      arr.remove(idx);
      await flushPromises();
    }

    seen.length = 0;
    form.resetForm({ values: { rows: [{ name: 'saved' }] } });

    expect(seen.filter(names => names.length > 1)).toEqual([]);
    expect(form.values.rows).toEqual([{ name: 'saved' }]);
    await flushPromises();
    expect(arr.fields.value.map(field => field.value)).toEqual([{ name: 'saved' }]);
  });

  test('shows no row the array does not have when an earlier reset already shortened the array', async () => {
    const { form, seen } = await mountRows(5);

    form.resetForm({ values: { rows: [{ name: 'first save' }] } });
    await flushPromises();

    seen.length = 0;
    form.resetForm({ values: { rows: [{ name: 'second save' }] } });

    expect(seen.filter(names => names.length > 1)).toEqual([]);
    expect(form.values.rows).toEqual([{ name: 'second save' }]);
  });

  test('still fills the rows a longer reset brings back', async () => {
    const { form, arr, seen } = await mountRows(3);

    arr.remove(0);
    arr.remove(0);
    await flushPromises();
    const rows = [{ name: 'a' }, { name: 'b' }, { name: 'c' }];

    seen.length = 0;
    form.resetForm({ values: { rows } });

    expect(seen.filter(names => names.includes(undefined))).toEqual([]);
    expect(form.values.rows).toEqual(rows);
  });
});
