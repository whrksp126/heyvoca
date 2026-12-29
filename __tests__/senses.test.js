import { sensesOf } from '../src/v2/pages/books/senses'

test('품사마다 그 품사의 뜻을 붙인다', () => {
  expect(sensesOf({ meaning: '대답, 대답하다', meaningPos: ['명사', '동사'], pos: '명사·동사' })).toEqual([{ pos: '명사', meaning: '대답' }, { pos: '동사', meaning: '대답하다' }])
})
test('같은 품사는 한 번만 적고 뜻을 잇는다', () => {
  expect(sensesOf({ meaning: '행복한, 기쁜', meaningPos: ['형용사', '형용사'] })).toEqual([{ pos: '형용사', meaning: '행복한, 기쁜' }])
})
test('일부만 품사를 알거나 짝이 안 맞는 경우', () => {
  expect(sensesOf({ meaning: '가, 나', meaningPos: ['명사', ''] })).toEqual([{ pos: '명사', meaning: '가' }, { pos: '', meaning: '나' }])
  expect(sensesOf({ meaning: '가, 나, 다', meaningPos: ['명사', '동사'], pos: '명사·동사' })).toEqual([{ pos: '명사·동사', meaning: '가, 나, 다' }])
  expect(sensesOf({ meaning: '가' })).toEqual([{ pos: '', meaning: '가' }])
})
