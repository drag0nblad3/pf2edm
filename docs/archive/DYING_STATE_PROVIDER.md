# Shared dying-state provider

This batch consolidates ordinary dying threshold and damage/recovery transitions into `dyingState.ts`. It fixes a native recovery bug: generic condition merging retains the greater value, so an earlier successful recovery that did not reach zero could leave Dying unchanged. Recovery now explicitly replaces Dying.

Tests cover default threshold, Doomed and Wounded, four recovery outcomes, stable/defeated guards, JSON replay, temporary HP, repeated/critical damage and Summoner/eidolon shared HP through actual damage settlement. The new suite is part of PWA CI.

The maximum is deliberately still 4; a feat named Diehard, imported or serialized, cannot change it. Next batch must establish exact Diehard source and acquisition authority, bind the reviewed derived provider and validate expected maximum in encounter checkpoints. Immediate death on independent Doomed application, all condition mutation routes, Heroic Recovery/fortune transaction serialization and full heritage eligibility remain separate gaps. No source readiness promotion.
