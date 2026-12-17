@startuml
title Компонентная диаграмма приложения «Лабиринт»

skinparam componentStyle rectangle
skinparam shadowing false

actor "Пользователь" as User

package "Браузерное приложение «Лабиринт»" {
  component "index.html\nСтраница приложения" as Page

  package "Представление и управление" {
    component "app.js\nРедактор и контроллер интерфейса" as App
  }

  package "Модели и данные" {
    component "Программа\nF1, F2, F3\nСлоты и команды" as Program
    component "Состояние выполнения\nRuntime, курсор, стек, статус" as Runtime
    component "Labyrinth\nСетка, старт и финиш" as Labyrinth
  }

  package "Бизнес-логика" {
    component "engine.js\nИнтерпретатор программы" as Engine
    component "levels.js\nУровни и генератор лабиринтов" as Levels
  }

  package "Контроль качества" {
    component "selfcheck.js\nПроверка правил и решений" as Selfcheck
  }

  database "localStorage\nПрогресс, программы, скорость" as Storage
}

User --> Page : просматривает и управляет
Page --> App : события элементов интерфейса
App --> Program : редактирует команды и условия
App --> Runtime : создает и отслеживает выполнение
App --> Labyrinth : отображает поле и курсор
App --> Levels : выбирает уровень или генерирует лабиринт
App --> Engine : start / reset / step
App --> Storage : сохраняет и загружает состояние

Levels --> Labyrinth : предоставляет сетку и стартовую позицию
Engine --> Program : читает слоты и команды
Engine --> Runtime : изменяет курсор, стек и статус
Engine --> Labyrinth : проверяет клетки и перемещает курсор

Selfcheck --> Levels : проверяет уровни и генерацию
Selfcheck --> Engine : запускает программы и проверяет результаты
Selfcheck --> Program : формирует тестовые программы
Selfcheck --> Runtime : анализирует состояние и ограничения

note right of Engine
  Поддерживает команды:
  вперёд, налево, направо,
  закрасить и вызвать функцию.
  Проверяет условия по цвету,
  стены, финиш и лимиты.
end note

note bottom of Levels
  Кампания: восемь уровней.
  Случайный лабиринт генерируется
  алгоритмом прохода сетки.
end note

@enduml
