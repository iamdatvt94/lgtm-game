import type { PuzzleTexts } from '../types';

export default {
  title: 'バッジのイニシャルを文字列メソッドのチェーンで作る',
  spec: `カンファレンスのバッジに印刷するイニシャルを返す。名前の各単語の最初の文字を大文字にし、単語の順に、間に何も入れずに並べたもの。

- name は 0 文字以上 40 文字以下で、含まれるのは a〜z と A〜Z の英字、それにスペースだけ。
- 単語とは、ひと続きの英字のこと。単語と単語の間は 1 個以上のスペースで区切る。name の先頭や末尾にスペースがあってもよい。
- name に単語が 1 つもなければ、結果は空文字列。`,
  message:
    'ループとフラグを消しました。名前を trim して単語に分け、それぞれの単語から頭文字を出してもらうだけです。中身のない名前には、これまでどおり空のバッジが出ます。',
  explanation:
    'split(" ") はスペース 1 個ごとに区切るので、スペースが 2 個続くと、その間に空の単語ができる。空の単語には最初の文字がない。word[0] は undefined になり、それに toUpperCase を呼ぶとエラーになる。旧コードのループは、スペースが何個続いても 1 つの区切りとして扱っていた。',
  incident: '名前にスペースが 2 個続く来場者でカンファレンスの受付が停止、行列は駐車場まで',
  refusals: {
    'Pass exactly one argument: name.': '引数は name の 1 個だけにすること。',
    'name must be a string.': 'name は文字列にすること。',
    'name can be at most 40 characters long.': 'name は 40 文字以下にすること。',
    'name can hold only the letters a to z and A to Z, and spaces.':
      'name に使えるのは、a〜z と A〜Z の英字とスペースだけ。',
  },
} satisfies PuzzleTexts;
